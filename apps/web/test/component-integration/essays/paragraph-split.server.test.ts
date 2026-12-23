import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  essayCitations,
  essayWordChanges,
  outlineNodes,
} from "@/server/shared/db/tables/essays.ts";
import { outlineSummary } from "@/util/features/essays/outline.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  readEssayOutline,
  readParagraphEditor,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { savedParagraph, testEssay } from "./essay-test-kit.ts";

const SPLIT_WORDS = 6;

describe("splitting and joining paragraphs", () => {
  test("splitting and joining move citation rows with their markers and keep the net word changes", async () => {
    const owner = await testUser();
    const quest = await testData(owner).quest();
    const address = await testEssay(owner.id, quest.id, "River records");
    const citation = crypto.randomUUID();
    const marker = `\uFFFC${citation}\uFFFC`;
    const { id, version } = savedParagraph(
      await saveParagraph(owner.id, address, {
        text: `The rain stopped. Roads were flooded. ${marker}`,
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

    const ledger = await getDb()
      .select()
      .from(essayWordChanges)
      .where(eq(essayWordChanges.essayId, address.essayId));

    expect(
      ledger.reduce((sum, row) => sum + row.wordsAfter - row.wordsBefore, 0),
    ).toBe(SPLIT_WORDS);
  });

  test("splitting a paragraph keeps its parts in order, in its place", async () => {
    const owner = await testUser();
    const quest = await testData(owner).quest();
    const address = await testEssay(owner.id, quest.id, "Floods and memory");
    async function outline(): Promise<string[]> {
      const { nodes } = await readEssayOutline(owner.id, address);
      return nodes.map((node) => {
        if (node.kind === "section") {
          return `§ ${node.name}`;
        }
        return node.content;
      });
    }
    const section = await changeOutline(owner.id, address, {
      kind: "add",
      node: { kind: "section", name: "Floods" },
    });
    requireTestCondition(section.kind === "saved", "Section not added");
    const [floods] = (await readEssayOutline(owner.id, address)).nodes;
    requireTestCondition(floods !== undefined, "Section not found");
    const first = savedParagraph(
      await saveParagraph(owner.id, address, { text: "A.", inside: floods.id }),
    );
    const middle = savedParagraph(
      await saveParagraph(owner.id, address, { text: "B.", after: first.id }),
    );
    await saveParagraph(owner.id, address, { text: "C.", after: middle.id });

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
      after: first.id,
    });
    await saveParagraph(owner.id, address, { text: "E1.\n\nE2.\n\nE3." });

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
    const quest = await testData(owner).quest();
    const address = await testEssay(owner.id, quest.id, "Tides");
    const first = savedParagraph(
      await saveParagraph(owner.id, address, {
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
    const ledger = await getDb()
      .select()
      .from(essayWordChanges)
      .where(eq(essayWordChanges.essayId, address.essayId));

    // The removed paragraph keeps a position of its own, for undo.
    expect(new Set(rows.map(({ position }) => position)).size).toBe(
      nodes.length + 1,
    );
    expect(
      ledger.reduce((sum, row) => sum + row.wordsAfter - row.wordsBefore, 0),
    ).toBe(outlineSummary(nodes).words);
  });
});
