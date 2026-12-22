import { describe, expect, test } from "vitest";
import {
  readEssayOutline,
  readParagraphEditor,
} from "@/server/db/features/essays/essay-reads.ts";
import { readEssaySummaries } from "@/server/db/features/essays/essay-summary-reads.ts";
import { readEssayTools } from "@/server/db/features/essays/essay-word-reads.ts";
import { changeOutline } from "@/server/db/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { outlineSummary } from "@/shared/rules/essays/outline.ts";
import { nodeLabel } from "@/shared/text/essays/prose.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { testEssay } from "./essay-test-kit.ts";

describe("essay outline", () => {
  test("members share nested moves and undo while retaining their own last edited paragraph", async () => {
    expect.hasAssertions();

    const [owner, writer, outsider] = await Promise.all([
      testUser(),
      testUser(),
      testUser(),
    ]);
    const quest = await testData(owner).quest();
    await addMember(owner, quest.id, writer);
    const address = await testEssay(owner.id, quest.id, "River towns");
    function read(): ReturnType<typeof readEssayOutline> {
      return readEssayOutline(owner.id, address);
    }
    async function summary(): Promise<unknown> {
      const summaries = await readEssaySummaries(owner.id, quest.id);
      return summaries.get(address.essayId);
    }

    await expect(
      savePassage(
        writer.id,
        quest.id,
        { type: "task", name: "Items" },
        { listId: address.essayId },
      ),
    ).resolves.toBeUndefined();

    await Promise.all([
      changeOutline(writer.id, address, {
        kind: "add",
        node: { kind: "section", name: "Records" },
      }),
      changeOutline(writer.id, address, {
        kind: "add",
        node: { kind: "section", name: "Floods" },
      }),
      saveParagraph(writer.id, address, { text: "Water rose a foot." }),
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
    ).resolves.toStrictEqual({ kind: "unavailable" });
    expect((await readEssayOutline(outsider.id, address)).nodes).toHaveLength(
      0,
    );
    await expect(
      readEssaySummaries(outsider.id, quest.id),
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
    ).resolves.toStrictEqual({ kind: "unavailable" });
  });

  test("a section's menu adds paragraphs and sections at the end of that section", async () => {
    expect.hasAssertions();

    const owner = await testUser();
    const quest = await testData(owner).quest();
    const address = await testEssay(owner.id, quest.id, "River towns");
    await changeOutline(owner.id, address, {
      kind: "add",
      node: { kind: "section", name: "Records" },
    });
    await changeOutline(owner.id, address, {
      kind: "add",
      node: { kind: "section", name: "Floods" },
    });
    const sections = (await readEssayOutline(owner.id, address)).nodes;
    const records = sections.find((node) => nodeLabel(node) === "Records");
    requireTestCondition(records !== undefined, "Section not created");
    await saveParagraph(owner.id, address, {
      text: "Ledgers survived.",
      inside: records.id,
    });

    await expect(
      readParagraphEditor(owner.id, address, { inside: records.id }),
    ).resolves.toMatchObject({ section: "Records", index: 1 });

    await changeOutline(owner.id, address, {
      kind: "add",
      inside: records.id,
      node: { kind: "section", name: "Ledgers" },
    });
    await saveParagraph(owner.id, address, {
      text: "Maps followed.",
      inside: records.id,
    });

    const { nodes } = await readEssayOutline(owner.id, address);

    expect(
      nodes.map((node) => [nodeLabel(node), node.parentId === records.id]),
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
        inside: paragraph.id,
        node: { kind: "section", name: "Notes" },
      }),
    ).resolves.toStrictEqual({ kind: "destination" });
  });

  test("a change to a section that is gone shows the user the outline as it is now", async () => {
    const owner = await testUser();
    const quest = await testData(owner).quest();
    const address = await testEssay(owner.id, quest.id, "River towns");
    await changeOutline(owner.id, address, {
      kind: "add",
      node: { kind: "section", name: "Records" },
    });
    const { nodes } = await readEssayOutline(owner.id, address);
    const section = nodes.find(({ kind }) => kind === "section");
    requireTestCondition(section !== undefined, "The section was not added");
    await changeOutline(owner.id, address, { kind: "remove", id: section.id });

    await expect(
      doesWriteExpireRead(
        () => readEssayOutline(owner.id, address),
        async () => {
          await expect(
            changeOutline(owner.id, address, {
              kind: "rename",
              id: section.id,
              name: "Floods",
            }),
          ).resolves.toStrictEqual({ kind: "unavailable" });
        },
      ),
    ).resolves.toBe(true);
  });
});
