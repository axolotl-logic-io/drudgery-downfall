import { describe, expect, test } from "vitest";
import {
  addSection,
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
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { outlineSummary } from "@/util/features/essays/outline.ts";
import { nodeLabel } from "@/util/features/essays/prose.ts";

describe("essay outline", () => {
  test("members share nested moves and undo while retaining their own last edited paragraph", async () => {
    expect.hasAssertions();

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
    ).resolves.toBe("missing");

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
    ).resolves.toStrictEqual({ kind: "unavailable" });
  });

  test("a section's menu adds paragraphs and sections at the end of that section", async () => {
    expect.hasAssertions();

    const owner = await testUser();
    const grimoire = await testData(owner).grimoire();
    const address = await testEssay(owner.id, grimoire.id, "River towns");
    const records = await addSection(owner.id, address, "Records");
    await addSection(owner.id, address, "Floods");
    await saveParagraph(owner.id, address, {
      text: "Ledgers survived.",
      inside: records,
    });

    await expect(
      readParagraphEditor(owner.id, address, { inside: records }),
    ).resolves.toMatchObject({ section: "Records", index: 1 });

    await changeOutline(owner.id, address, {
      kind: "add",
      inside: records,
      node: { kind: "section", name: "Ledgers" },
    });
    await saveParagraph(owner.id, address, {
      text: "Maps followed.",
      inside: records,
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
        inside: paragraph.id,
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
          ).resolves.toStrictEqual({ kind: "unavailable" });
        },
      ),
    ).resolves.toBe(true);
  });
});
