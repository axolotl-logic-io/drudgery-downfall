// Pinned lists, on the server: which of a
// quest's lists are pinned, in what order, for everyone in the quest. A
// quest's first list starts pinned, and any list made later or moved in
// starts unpinned. Pinning adds a list after the others; a move puts it
// just before another pinned list, or last. Only those in the quest can
// change its pins, and a change expires what its members read.

import { describe, expect, test } from "vitest";
import { changePassagePinAction } from "@/actions/passages/passage-pin-actions.ts";
import type { User } from "@/domain/accounts/user.ts";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import type { Passage } from "@/domain/passages/passage.ts";
import type { PassagePin } from "@/domain/passages/passage-pin-layout.ts";
import { readPassageSummaries } from "@/server/db/features/grimoires/passage-summary-reads.ts";
import {
  pinPassage,
  placePinnedPassage,
} from "@/server/db/features/passages/passage-pin-writes.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { pinRows } from "@/shared/rules/passages/passage-pin-layout.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { twoUsers } from "../test-database/two-users-test-kit.ts";

// A new quest of the owner's, its Tasks and Ideas, and two lists made
// after them, Quotes and Counts.
async function grimoireOfFour(owner: User): Promise<{
  readonly quest: Grimoire;
  readonly tasks: Passage;
  readonly ideas: Passage;
  readonly quotes: Passage;
  readonly counts: Passage;
}> {
  const quest = await testData(owner).quest("Essay on third places");
  const quotes = await savePassage(owner.id, quest.id, {
    name: "Quotes",
    type: "task",
  });
  const counts = await savePassage(owner.id, quest.id, {
    name: "Counts",
    type: "tally",
  });
  const [tasks, ideas] = await readPassages(owner.id, quest.id);
  requireTestCondition(
    tasks !== undefined &&
      ideas !== undefined &&
      typeof quotes === "object" &&
      "id" in quotes &&
      typeof counts === "object" &&
      "id" in counts,
    "The quest has Tasks, Ideas, Quotes and Counts",
  );
  return { quest, tasks, ideas, quotes, counts };
}

// The quest's pins, as its Overview reads them for user.
async function readPins(
  user: User,
  quest: Grimoire,
): Promise<readonly PassagePin[]> {
  return (await readPassageSummaries(user.id, quest.id)).pins;
}

// The names of the quest's pinned lists, in their pinned order.
async function pinnedNames(
  user: User,
  quest: Grimoire,
  passages: readonly Passage[],
): Promise<string[]> {
  const pins = await readPins(user, quest);
  return pins.map(
    ({ id }) => passages.find((list) => list.id === id)?.name ?? "unknown",
  );
}

describe("use_case_pin_passages", () => {
  test("only Tasks starts pinned, and other scrolls pin after it and can be unpinned", async () => {
    const owner = await testUser();
    const { quest, tasks, ideas, quotes, counts } = await grimoireOfFour(owner);
    const all = [tasks, ideas, quotes, counts];

    await expect(pinnedNames(owner, quest, all)).resolves.toStrictEqual([
      tasks.name,
    ]);

    await expect(pinPassage(owner.id, quest.id, counts.id, true)).resolves.toBe(
      "saved",
    );
    await expect(pinPassage(owner.id, quest.id, quotes.id, true)).resolves.toBe(
      "saved",
    );
    await expect(pinnedNames(owner, quest, all)).resolves.toStrictEqual([
      tasks.name,
      counts.name,
      quotes.name,
    ]);

    await expect(pinPassage(owner.id, quest.id, counts.id, true)).resolves.toBe(
      "unchanged",
    );
    await expect(pinPassage(owner.id, quest.id, tasks.id, false)).resolves.toBe(
      "saved",
    );
    await expect(pinPassage(owner.id, quest.id, ideas.id, false)).resolves.toBe(
      "unchanged",
    );
    await expect(pinnedNames(owner, quest, all)).resolves.toStrictEqual([
      counts.name,
      quotes.name,
    ]);

    await expect(pinPassage(owner.id, quest.id, tasks.id, true)).resolves.toBe(
      "saved",
    );
    await expect(pinnedNames(owner, quest, all)).resolves.toStrictEqual([
      counts.name,
      quotes.name,
      tasks.name,
    ]);
  });

  test("moves a pinned list before another, or last", async () => {
    const owner = await testUser();
    const { quest, tasks, ideas, quotes, counts } = await grimoireOfFour(owner);
    const all = [tasks, ideas, quotes, counts];
    // Each pin goes after the one before it.
    await pinPassage(owner.id, quest.id, ideas.id, true);
    await pinPassage(owner.id, quest.id, quotes.id, true);
    await pinPassage(owner.id, quest.id, counts.id, true);

    await expect(
      placePinnedPassage(owner.id, quest.id, {
        listId: counts.id,
        target: ideas.id,
      }),
    ).resolves.toBe("saved");
    await expect(pinnedNames(owner, quest, all)).resolves.toStrictEqual([
      tasks.name,
      counts.name,
      ideas.name,
      quotes.name,
    ]);

    await expect(
      placePinnedPassage(owner.id, quest.id, {
        listId: tasks.id,
        target: undefined,
      }),
    ).resolves.toBe("saved");
    await expect(pinnedNames(owner, quest, all)).resolves.toStrictEqual([
      counts.name,
      ideas.name,
      quotes.name,
      tasks.name,
    ]);
  });

  test("shares row changes even when the pinned order stays the same", async () => {
    const owner = await testUser();
    const member = await testUser();
    const { quest, tasks, ideas, quotes } = await grimoireOfFour(owner);
    await addMember(owner, quest.id, member);
    await pinPassage(owner.id, quest.id, ideas.id, true);
    await pinPassage(owner.id, quest.id, quotes.id, true);

    await expect(
      doesWriteExpireRead(
        () => readPins(owner, quest),
        () =>
          placePinnedPassage(member.id, quest.id, {
            listId: quotes.id,
            target: ideas.id,
            edge: "right",
          }),
      ),
    ).resolves.toBe(true);
    expect(pinRows(await readPins(owner, quest))).toStrictEqual([
      [tasks.id],
      [ideas.id, quotes.id],
    ]);

    await pinPassage(member.id, quest.id, ideas.id, false);

    expect(pinRows(await readPins(owner, quest))).toStrictEqual([
      [tasks.id],
      [quotes.id],
    ]);
  });

  test("won't move a list that isn't pinned, or before one that isn't", async () => {
    const owner = await testUser();
    const { quest, tasks, ideas, quotes, counts } = await grimoireOfFour(owner);
    const all = [tasks, ideas, quotes, counts];
    await pinPassage(owner.id, quest.id, quotes.id, true);

    await expect(
      placePinnedPassage(owner.id, quest.id, {
        listId: ideas.id,
        target: tasks.id,
      }),
    ).resolves.toBe("missing");
    await expect(
      placePinnedPassage(owner.id, quest.id, {
        listId: quotes.id,
        target: counts.id,
      }),
    ).resolves.toBe("missing");
    await expect(pinnedNames(owner, quest, all)).resolves.toStrictEqual([
      tasks.name,
      quotes.name,
    ]);
  });

  test("a list moved in from another quest arrives unpinned", async () => {
    const owner = await testUser();
    const { quest, tasks, ideas, quotes, counts } = await grimoireOfFour(owner);
    const other = await testData(owner).quest("Field notes");
    await pinPassage(owner.id, quest.id, quotes.id, true);

    const moved = await savePassage(
      owner.id,
      quest.id,
      { name: quotes.name, type: "task" },
      { listId: quotes.id, destination: other.id },
    );

    requireTestCondition(typeof moved === "object", "Quotes moved");

    await expect(
      pinnedNames(owner, quest, [tasks, ideas, counts]),
    ).resolves.toStrictEqual([tasks.name]);

    const otherPins = await readPins(owner, other);

    expect(otherPins.map(({ id }) => id)).not.toContain(quotes.id);
  });

  test("a member's pins are the quest's, and expire what its owner reads", async () => {
    const owner = await testUser();
    const member = await testUser();
    const { quest, tasks, ideas, quotes, counts } = await grimoireOfFour(owner);
    await addMember(owner, quest.id, member);

    await expect(
      doesWriteExpireRead(
        () => readPins(owner, quest),
        () => pinPassage(member.id, quest.id, ideas.id, true),
      ),
    ).resolves.toBe(true);
    await expect(
      pinnedNames(owner, quest, [tasks, ideas, quotes, counts]),
    ).resolves.toStrictEqual([tasks.name, ideas.name]);
    await expect(
      doesWriteExpireRead(
        () => readPins(member, quest),
        () =>
          placePinnedPassage(owner.id, quest.id, {
            listId: ideas.id,
            target: tasks.id,
          }),
      ),
    ).resolves.toBe(true);
    await expect(
      pinnedNames(member, quest, [tasks, ideas, quotes, counts]),
    ).resolves.toStrictEqual([ideas.name, tasks.name]);
  });

  test("another user can neither read nor change a quest's pins", async () => {
    const { her, other, otherData } = await twoUsers();
    const foreign = await otherData.quest();
    const [tasks, ideas] = await readPassages(other.id, foreign.id);
    requireTestCondition(
      tasks !== undefined && ideas !== undefined,
      "A new quest has Tasks and Ideas",
    );

    await expect(readPins(her, foreign)).resolves.toStrictEqual([]);
    await expect(
      changePassagePinAction({
        questId: foreign.id,
        change: { kind: "pin", id: ideas.id, pinned: true },
      }),
    ).resolves.toStrictEqual({ ok: false });
    await expect(
      changePassagePinAction({
        questId: foreign.id,
        change: { kind: "move", id: tasks.id },
      }),
    ).resolves.toStrictEqual({ ok: false });
    await expect(readPins(other, foreign)).resolves.toStrictEqual([
      { id: tasks.id, row: null },
    ]);
  });

  test("the actions refuse ids that aren't ids", async () => {
    const { herData } = await twoUsers();
    const quest = await herData.quest();

    await expect(
      changePassagePinAction({
        questId: quest.id,
        change: { kind: "pin", id: "not-a-list", pinned: true },
      }),
    ).resolves.toStrictEqual({ ok: false });
    await expect(
      changePassagePinAction({
        questId: "not-a-quest",
        change: { kind: "move", id: "not-a-list" },
      }),
    ).resolves.toStrictEqual({ ok: false });
  });
});
