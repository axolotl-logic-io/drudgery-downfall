// Writes that wait while another changes the same outline. Each must act on
// what the earlier one left, so no text, place or word count is lost.
import { asc, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  essayWordChanges,
  outlineNodes,
} from "@/server/shared/db/tables/essays.ts";
import { wordCount } from "@/util/features/essays/prose.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { readEssayOutline } from "../../support/test-database/page-reads-test-kit.ts";
import { inTurn, savedParagraph, sharedEssay } from "./essay-test-kit.ts";

type Write = () => Promise<unknown>;

async function addSection(
  user: UserId,
  address: EssayAddress,
  name: string,
): Promise<NodeId> {
  await changeOutline(user, address, {
    kind: "add",
    node: { kind: "section", name },
  });
  const { nodes } = await readEssayOutline(user, address);
  const added = nodes.find(
    (node) => node.kind === "section" && node.name === name,
  );
  requireTestCondition(added !== undefined, "The section was not added");
  return added.id;
}

async function undoRemoval(
  user: UserId,
  address: EssayAddress,
  id: NodeId,
): Promise<void> {
  const [node] = await getDb()
    .select({ removal: outlineNodes.removal })
    .from(outlineNodes)
    .where(eq(outlineNodes.id, id));
  const removal = node?.removal ?? null;
  requireTestCondition(removal !== null, "The node was not removed");
  await changeOutline(user, address, { kind: "undo", id, removal });
}

// Each visible node's name or text, with its parent.
async function outline(
  user: UserId,
  address: EssayAddress,
): Promise<[string, NodeId | null][]> {
  const { nodes } = await readEssayOutline(user, address);
  return nodes.map((node) => {
    if (node.kind === "section") {
      return [node.name, node.parentId];
    }
    return [node.content, node.parentId];
  });
}

// The words that the essay's saves, removals and restorations add up to.
async function countedWords({ essayId }: EssayAddress): Promise<number> {
  const changes = await getDb()
    .select()
    .from(essayWordChanges)
    .where(eq(essayWordChanges.essayId, essayId));
  return changes.reduce(
    (sum, { wordsBefore, wordsAfter }) => sum + wordsAfter - wordsBefore,
    0,
  );
}

describe("a save and a move of its paragraph", () => {
  test.each<{
    readonly earlier: string;
    readonly inOrder: (move: Write, save: Write) => Write[];
  }>([
    { earlier: "move", inOrder: (move: Write, save: Write) => [move, save] },
    { earlier: "save", inOrder: (move: Write, save: Write) => [save, move] },
  ])(
    "keep the new text in the new place when the $earlier goes first",
    async ({ inOrder }) => {
      const { owner, member, address, first } = await sharedEssay("It rained.");
      const records = await addSection(owner.id, address, "Records");
      savedParagraph(
        await saveParagraph(owner.id, address, {
          text: "Ledgers.",
          inside: records,
        }),
      );
      const writes = inOrder(
        () =>
          changeOutline(owner.id, address, {
            kind: "move",
            id: first.id,
            to: { parentId: records },
          }),
        () =>
          saveParagraph(member.id, address, {
            id: first.id,
            version: first.version,
            text: "It rained for days.",
          }),
      );

      await expect(inTurn(address, ...writes)).resolves.toMatchObject([
        { kind: "saved" },
        { kind: "saved" },
      ]);
      await expect(outline(owner.id, address)).resolves.toStrictEqual([
        ["Records", null],
        ["Ledgers.", records],
        ["It rained for days.", records],
      ]);
    },
  );
});

describe("a save and a removal of its section", () => {
  test("refuses the save after the removal, and Undo brings back the old text", async () => {
    const { owner, member, address, first } = await sharedEssay("Preface.");
    const records = await addSection(owner.id, address, "Records");
    const inside = savedParagraph(
      await saveParagraph(owner.id, address, {
        text: "Water rose.",
        inside: records,
      }),
    );

    const [, ...saves] = await inTurn(
      address,
      () => changeOutline(owner.id, address, { kind: "remove", id: records }),
      () =>
        saveParagraph(member.id, address, {
          id: inside.id,
          version: inside.version,
          text: "Water rose a whole foot.",
        }),
      () =>
        saveParagraph(member.id, address, { text: "Later.", inside: records }),
    );

    expect(saves).toStrictEqual([
      { kind: "unavailable" },
      { kind: "unavailable" },
    ]);
    await expect(outline(owner.id, address)).resolves.toStrictEqual([
      [first.text, null],
    ]);
    await expect(countedWords(address)).resolves.toBe(wordCount(first.text));

    await undoRemoval(owner.id, address, records);

    await expect(outline(owner.id, address)).resolves.toStrictEqual([
      [first.text, null],
      ["Records", null],
      ["Water rose.", records],
    ]);
  });

  test("keep the new text, and count its words out and in again, when the save goes first", async () => {
    const { owner, member, address, first } = await sharedEssay("Preface.");
    const records = await addSection(owner.id, address, "Records");
    const inside = savedParagraph(
      await saveParagraph(owner.id, address, {
        text: "Water rose.",
        inside: records,
      }),
    );
    const text = "Water rose a whole foot.";

    await inTurn(
      address,
      () =>
        saveParagraph(member.id, address, {
          id: inside.id,
          version: inside.version,
          text,
        }),
      () => changeOutline(owner.id, address, { kind: "remove", id: records }),
    );

    await expect(countedWords(address)).resolves.toBe(wordCount(first.text));

    await undoRemoval(owner.id, address, records);

    await expect(outline(owner.id, address)).resolves.toStrictEqual([
      [first.text, null],
      ["Records", null],
      [text, records],
    ]);
    await expect(countedWords(address)).resolves.toBe(
      wordCount(`${first.text} ${text}`),
    );
  });
});

describe("changes that insert at the same place", () => {
  // Postgres can let waiting writes through in any order, so this checks only
  // what holds in every order.
  test("all go between it and the next node, and no two nodes share a position", async () => {
    const { owner, member, address, first } = await sharedEssay("One.");
    const { id, version, text } = first;
    savedParagraph(await saveParagraph(owner.id, address, { text: "Two." }));

    await expect(
      inTurn(
        address,
        () =>
          changeOutline(owner.id, address, {
            kind: "add",
            after: id,
            node: { kind: "section", name: "Floods" },
          }),
        () =>
          changeOutline(member.id, address, {
            kind: "add",
            after: id,
            node: { kind: "section", name: "Droughts" },
          }),
        () => saveParagraph(member.id, address, { text: "New.", after: id }),
        () =>
          saveParagraph(owner.id, address, {
            id,
            version,
            text: `${text}\n\nSplit.`,
          }),
      ),
    ).resolves.toMatchObject([
      { kind: "saved" },
      { kind: "saved" },
      { kind: "saved" },
      { kind: "saved" },
    ]);

    const nodes = await getDb()
      .select({
        text: outlineNodes.content,
        name: outlineNodes.name,
        position: outlineNodes.position,
      })
      .from(outlineNodes)
      .where(eq(outlineNodes.essayId, address.essayId))
      .orderBy(asc(outlineNodes.position));
    const shown = nodes.map(({ name, text: content }) => name ?? content);
    const added = ["Floods", "Droughts", "New.", "Split."];

    expect(nodes.map(({ position }) => position)).toStrictEqual([
      ...nodes.keys(),
    ]);
    expect([shown[0], shown.at(-1)]).toStrictEqual(["One.", "Two."]);
    expect(shown).toHaveLength(added.length + 2);
    expect(new Set(shown.slice(1, -1))).toStrictEqual(new Set(added));
  });
});
