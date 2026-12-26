import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  addSection,
  sharedEssay,
  testEssay,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readEssayOutline,
  readEssaySummaries,
  readEssayTools,
  readParagraphEditor,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { outlineSummary } from "@/shared/features/essays/outline.ts";

function nodeLabel(node: OutlineNode): string {
  return node.kind === "section" ? node.name : node.content;
}

describe("essay outline", () => {
  test("members share nested moves and undo while retaining their own last edited paragraph", async () => {
    const [owner, writer, outsider] = await Promise.all([
      testUser(),
      testUser(),
      testUser(),
    ]);
    const grimoire = await testData(owner).grimoire();
    await addMember(owner, grimoire.id, writer);
    const address = await testEssay(owner.id, grimoire.id, "River towns");
    function read(): ReturnType<typeof readEssayOutline> {
      return readEssayOutline(owner.id, address);
    }
    async function summary(): Promise<unknown> {
      const summaries = await readEssaySummaries(owner.id, grimoire.id);
      return summaries.get(address.essayId);
    }

    await expect(
      savePassage(
        writer.id,
        grimoire.id,
        { type: "task", name: "Errands" },
        { passageId: address.essayId },
      ),
    ).resolves.toStrictEqual({ kind: "missing" });

    await Promise.all([
      changeOutline(writer.id, address, {
        place: { kind: "end" },
        kind: "add",
        node: { kind: "section", name: "Records" },
      }),
      changeOutline(writer.id, address, {
        place: { kind: "end" },
        kind: "add",
        node: { kind: "section", name: "Floods" },
      }),
      saveParagraph(writer.id, address, {
        place: { kind: "end" },
        text: "Water rose a foot.",
      }),
    ]);
    const { nodes } = await read();
    const records = nodes.find((node) => nodeLabel(node) === "Records");
    const floods = nodes.find((node) => nodeLabel(node) === "Floods");
    const paragraph = nodes.find((node) => node.kind === "paragraph");
    requireTestCondition(
      records !== undefined && floods !== undefined && paragraph !== undefined,
      "The outline lost a concurrent addition",
    );

    await expect(
      changeOutline(outsider.id, address, {
        kind: "remove",
        id: records.id,
      }),
    ).resolves.toStrictEqual({ kind: "missing" });
    expect((await readEssayOutline(outsider.id, address)).nodes).toHaveLength(
      0,
    );
    await expect(
      readEssaySummaries(outsider.id, grimoire.id),
    ).resolves.toStrictEqual(new Map());

    await expect(
      doesWriteExpireRead(read, async () => {
        await expect(
          changeOutline(writer.id, address, {
            kind: "move",
            id: records.id,
            to: { parentId: floods.id },
          }),
        ).resolves.toStrictEqual({ kind: "saved" });
      }),
    ).resolves.toBe(true);
    await expect(
      changeOutline(writer.id, address, {
        kind: "move",
        id: paragraph.id,
        to: { parentId: records.id },
      }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      changeOutline(writer.id, address, {
        kind: "move",
        id: floods.id,
        to: { parentId: records.id },
      }),
    ).resolves.toStrictEqual({ kind: "cycle" });
    expect((await read()).nodes.map(nodeLabel)).toStrictEqual([
      "Floods",
      "Records",
      "Water rose a foot.",
    ]);
    expect((await read()).lastEdited).toBeUndefined();
    expect((await readEssayOutline(writer.id, address)).lastEdited).toBe(
      paragraph.id,
    );

    const removed = await changeOutline(owner.id, address, {
      kind: "remove",
      id: floods.id,
    });
    requireTestCondition(
      removed.kind === "saved",
      "The section was not removed",
    );
    const { undo } = removed;
    requireTestCondition(
      undo !== undefined,
      "Removing the section offered no Undo",
    );

    expect((await read()).nodes).toHaveLength(0);
    await expect(summary()).resolves.toStrictEqual(outlineSummary([]));
    await expect(readEssayTools(writer.id, address)).resolves.toMatchObject({
      paragraphCount: 0,
    });
    await expect(
      doesWriteExpireRead(summary, async () => {
        await expect(
          changeOutline(owner.id, address, { kind: "undo", ...undo }),
        ).resolves.toStrictEqual({ kind: "saved" });
      }),
    ).resolves.toBe(true);

    const restored = await read();

    expect(restored.nodes.map(nodeLabel)).toStrictEqual([
      "Floods",
      "Records",
      "Water rose a foot.",
    ]);
    await expect(summary()).resolves.toStrictEqual({
      words: 4,
      paragraphs: 1,
      sections: ["Floods"],
    });
    await expect(readEssayTools(writer.id, address)).resolves.toMatchObject({
      paragraphCount: 1,
    });
    await expect(
      changeOutline(owner.id, address, { kind: "undo", ...undo }),
    ).resolves.toStrictEqual({ kind: "missing" });
  });

  test("a section's menu adds paragraphs and sections at the end of that section", async () => {
    const owner = await testUser();
    const grimoire = await testData(owner).grimoire();
    const address = await testEssay(owner.id, grimoire.id, "River towns");
    const records = await addSection(owner.id, address, "Records");
    await addSection(owner.id, address, "Floods");
    await saveParagraph(owner.id, address, {
      text: "Ledgers survived.",
      place: { kind: "inside", id: records },
    });

    await expect(
      readParagraphEditor(owner.id, address, {
        place: { kind: "inside", id: records },
      }),
    ).resolves.toMatchObject({ section: "Records", index: 1 });

    await changeOutline(owner.id, address, {
      kind: "add",
      place: { kind: "inside", id: records },
      node: { kind: "section", name: "Ledgers" },
    });
    await saveParagraph(owner.id, address, {
      text: "Maps followed.",
      place: { kind: "inside", id: records },
    });

    const { nodes } = await readEssayOutline(owner.id, address);

    expect(
      nodes.map((node) => [nodeLabel(node), node.parentId === records]),
    ).toStrictEqual([
      ["Records", false],
      ["Ledgers survived.", true],
      ["Ledgers", true],
      ["Maps followed.", true],
      ["Floods", false],
    ]);

    const paragraph = nodes.find((node) => node.kind === "paragraph");
    requireTestCondition(paragraph !== undefined, "Paragraph not created");

    await expect(
      changeOutline(owner.id, address, {
        kind: "add",
        place: { kind: "inside", id: paragraph.id },
        node: { kind: "section", name: "Notes" },
      }),
    ).resolves.toStrictEqual({ kind: "destination" });
  });

  test("a section is renamed, and a change to one that is gone shows the user the outline as it is now", async () => {
    const owner = await testUser();
    const grimoire = await testData(owner).grimoire();
    const address = await testEssay(owner.id, grimoire.id, "River towns");
    const id = await addSection(owner.id, address, "Records");

    await expect(
      changeOutline(owner.id, address, { kind: "rename", id, name: "Rivers" }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(readEssayOutline(owner.id, address)).resolves.toMatchObject({
      nodes: [{ id, name: "Rivers" }],
    });

    await changeOutline(owner.id, address, { kind: "remove", id });

    await expect(
      doesWriteExpireRead(
        () => readEssayOutline(owner.id, address),
        async () => {
          await expect(
            changeOutline(owner.id, address, {
              kind: "rename",
              id,
              name: "Floods",
            }),
          ).resolves.toStrictEqual({ kind: "missing" });
        },
      ),
    ).resolves.toBe(true);
  });

  test("a move to where the section already is answers saved and expires only the mover's reads", async () => {
    const { owner, member, address } = await sharedEssay("The river rose.");
    const id = await addSection(owner.id, address, "Floods");
    async function move(): Promise<void> {
      await expect(
        changeOutline(owner.id, address, {
          kind: "move",
          id,
          to: { parentId: null },
        }),
      ).resolves.toStrictEqual({ kind: "saved" });
    }

    await expect(
      doesWriteExpireRead(() => readEssayOutline(owner.id, address), move),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(() => readEssayOutline(member.id, address), move),
    ).resolves.toBe(false);
  });

  test("the side panel counts the words in the text, whatever the stored changes add up to", async () => {
    const { owner, address } = await sharedEssay("The river rose.");
    await getDb()
      .update(essayWordChanges)
      .set({ wordsAfter: sql`${essayWordChanges.wordsAfter} + 5` })
      .where(eq(essayWordChanges.essayId, address.essayId));

    await expect(readEssayTools(owner.id, address)).resolves.toMatchObject({
      count: 3,
    });
  });
});
