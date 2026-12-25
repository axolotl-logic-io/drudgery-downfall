import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  addSection,
  countedWords,
  savedParagraph,
  testEssay,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readEssayOutline,
  readParagraphEditor,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  essayCitations,
  outlineNodes,
} from "@/server/shared/db/tables/essays.ts";
import { outlineSummary } from "@/util/features/essays/outline.ts";

const SPLIT_WORDS = 6;

describe("splitting and joining paragraphs", () => {
  test("splitting and joining move citation rows with their markers and keep the net word changes", async () => {
    const owner = await testUser();
    const grimoire = await testData(owner).grimoire();
    const address = await testEssay(owner.id, grimoire.id, "River records");
    const citation = crypto.randomUUID();
    const marker = `\uFFFC${citation}\uFFFC`;
    const { id, version: firstVersion } = savedParagraph(
      await saveParagraph(owner.id, address, {
        place: { kind: "end" },
        text: "The rain stopped.",
      }),
    );
    await getDb()
      .insert(essayCitations)
      .values({
        id: citation,
        nodeId: id,
        worksCited: [{ text: "Floods", italic: true }],
        defaultText: "Lee",
        workKey: "library:lee",
      });
    const { version } = savedParagraph(
      await saveParagraph(owner.id, address, {
        id,
        version: firstVersion,
        text: `The rain stopped. Roads were flooded. ${marker}`,
      }),
    );

    const split = await saveParagraph(owner.id, address, {
      id,
      version,
      text: `The rain stopped.\n\nRoads were flooded. ${marker}`,
    });
    requireTestCondition(
      split.kind === "saved" && split.next !== undefined,
      "Paragraph did not split",
    );

    expect(split.current?.id).toBe(id);

    const lastEdited = await readEssayOutline(owner.id, address);

    expect(lastEdited.lastEdited).toBe(id);
    expect(outlineSummary(lastEdited.nodes).words).toBe(SPLIT_WORDS);

    const view = await readParagraphEditor(owner.id, address, {
      id: split.next,
    });

    expect(view?.current?.citations).toMatchObject([
      { id: citation, text: "Lee" },
    ]);
    expect(view?.current?.text).toBe(`Roads were flooded. ${marker}`);

    requireTestCondition(
      view?.current !== undefined,
      "Split paragraph could not be opened",
    );
    const stale = await saveParagraph(owner.id, address, {
      id,
      version,
      text: `The rain stopped. ${marker}`,
    });
    requireTestCondition(
      stale.kind === "conflict",
      "The split did not protect the stale draft",
    );
    const overwrite = await saveParagraph(owner.id, address, {
      id,
      version: stale.version,
      text: `The rain stopped. ${marker}`,
    });
    requireTestCondition(
      overwrite.kind === "saved" && overwrite.current !== undefined,
      "The stale draft could not be saved",
    );
    const copied = overwrite.current.citations.at(0);
    requireTestCondition(
      copied !== undefined,
      "The overwritten draft lost its citation",
    );

    expect(copied.text).toBe("Lee");
    expect(copied.id).not.toBe(citation);
    expect(
      (await readParagraphEditor(owner.id, address, { id: view.current.id }))
        ?.current?.citations,
    ).toMatchObject([{ id: citation, text: "Lee" }]);

    const joined = await saveParagraph(owner.id, address, {
      id: view.current.id,
      version: view.current.version,
      text: view.current.text,
      join: true,
    });

    expect(joined).toMatchObject({
      kind: "saved",
      current: {
        id,
        text: `The rain stopped. \uFFFC${copied.id}\uFFFC Roads were flooded. ${marker}`,
        citations: [copied, { id: citation, text: "Lee" }],
      },
    });
    await expect(
      readParagraphEditor(owner.id, address, { id: view.current.id }),
    ).resolves.toBeUndefined();

    await expect(countedWords(address)).resolves.toBe(SPLIT_WORDS);
  });

  test("splitting a paragraph keeps its parts in order, in its place", async () => {
    const owner = await testUser();
    const grimoire = await testData(owner).grimoire();
    const address = await testEssay(owner.id, grimoire.id, "Floods and memory");
    async function outline(): Promise<string[]> {
      const { nodes } = await readEssayOutline(owner.id, address);
      return nodes.map((node) => {
        if (node.kind === "section") {
          return `§ ${node.name}`;
        }
        return node.content;
      });
    }
    const floods = await addSection(owner.id, address, "Floods");
    const first = savedParagraph(
      await saveParagraph(owner.id, address, {
        text: "A.",
        place: { kind: "inside", id: floods },
      }),
    );
    const middle = savedParagraph(
      await saveParagraph(owner.id, address, {
        text: "B.",
        place: { kind: "after", id: first.id },
      }),
    );
    await saveParagraph(owner.id, address, {
      text: "C.",
      place: { kind: "after", id: middle.id },
    });

    await saveParagraph(owner.id, address, {
      id: middle.id,
      version: middle.version,
      text: "B1.\n\nB2.\n\nB3.\n\nB4.",
    });

    await expect(outline()).resolves.toStrictEqual([
      "§ Floods",
      "A.",
      "B1.",
      "B2.",
      "B3.",
      "B4.",
      "C.",
    ]);

    await saveParagraph(owner.id, address, {
      text: "N1.\n\nN2.\n\nN3.",
      place: { kind: "after", id: first.id },
    });
    await saveParagraph(owner.id, address, {
      place: { kind: "end" },
      text: "E1.\n\nE2.\n\nE3.",
    });

    await expect(outline()).resolves.toStrictEqual([
      "§ Floods",
      "A.",
      "N1.",
      "N2.",
      "N3.",
      "B1.",
      "B2.",
      "B3.",
      "B4.",
      "C.",
      "E1.",
      "E2.",
      "E3.",
    ]);
  });

  test("a joined paragraph whose text also splits keeps every part in place", async () => {
    const owner = await testUser();
    const grimoire = await testData(owner).grimoire();
    const address = await testEssay(owner.id, grimoire.id, "Tides");
    const first = savedParagraph(
      await saveParagraph(owner.id, address, {
        place: { kind: "end" },
        text: "A one.\n\nB one two.\n\nC.\n\nD.",
      }),
    );
    const [, second] = (await readEssayOutline(owner.id, address)).nodes;
    requireTestCondition(second !== undefined, "Second paragraph not found");

    await expect(
      saveParagraph(owner.id, address, {
        id: second.id,
        version: 0,
        text: "B one.\n\nB two.\n\nB three four.",
        join: true,
      }),
    ).resolves.toMatchObject({ kind: "saved", current: { id: first.id } });

    const { nodes, lastEdited } = await readEssayOutline(owner.id, address);

    expect(nodes).toMatchObject([
      { id: first.id, content: "A one. B one." },
      { content: "B two." },
      { content: "B three four." },
      { content: "C." },
      { content: "D." },
    ]);
    expect(lastEdited).toBe(first.id);

    const rows = await getDb()
      .select({ position: outlineNodes.position })
      .from(outlineNodes)
      .where(eq(outlineNodes.essayId, address.essayId));

    // The removed paragraph keeps a position of its own, for undo.
    expect(new Set(rows.map(({ position }) => position)).size).toBe(
      nodes.length + 1,
    );
    await expect(countedWords(address)).resolves.toBe(
      outlineSummary(nodes).words,
    );
  });
});
