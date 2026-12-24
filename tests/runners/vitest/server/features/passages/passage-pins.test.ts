import { describe, expect, test } from "vitest";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import {
  savedPassage,
  testData,
} from "#tests/shared/test-database/data-test-kit.ts";
import {
  readPassageSummaries,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changePassagePinAction } from "@/actions/features/passages/passage-pin-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";
import {
  pinPassage,
  placePinnedPassage,
} from "@/server/features/passages/passage-pin-writes.ts";
import { pinRows } from "@/util/features/passages/passage-pin-layout.ts";

// A new grimoire of the owner's, its Tasks and Ideas, and two passages made
// after them, Quotes and Counts.
async function grimoireOfFour(owner: User): Promise<{
  readonly grimoire: Grimoire;
  readonly tasks: Passage;
  readonly ideas: Passage;
  readonly quotes: Passage;
  readonly counts: Passage;
}> {
  const grimoire = await testData(owner).grimoire("Essay on third places");
  const quotes = await savedPassage(owner.id, grimoire.id, {
    name: "Quotes",
    type: "task",
  });
  const counts = await savedPassage(owner.id, grimoire.id, {
    name: "Counts",
    type: "tally",
  });
  const starting = await startingPassages(owner.id, grimoire.id);
  return { grimoire, ...starting, quotes, counts };
}

// The grimoire's pins, as its Overview reads them for user.
async function readPins(
  user: User,
  grimoire: Grimoire,
): Promise<readonly PassagePin[]> {
  return (await readPassageSummaries(user.id, grimoire.id))?.pins ?? [];
}

// The names of the grimoire's pinned passages, in their pinned order.
async function pinnedNames(
  user: User,
  grimoire: Grimoire,
  passages: readonly Passage[],
): Promise<string[]> {
  const pins = await readPins(user, grimoire);
  return pins.map(
    ({ id }) =>
      passages.find((passage) => passage.id === id)?.name ?? "unknown",
  );
}

describe("a grimoire's pinned passages", () => {
  test("only Tasks starts pinned, and other passages pin after it and can be unpinned", async () => {
    const owner = await testUser();
    const { grimoire, tasks, ideas, quotes, counts } =
      await grimoireOfFour(owner);
    const all = [tasks, ideas, quotes, counts];

    await expect(pinnedNames(owner, grimoire, all)).resolves.toStrictEqual([
      tasks.name,
    ]);

    await expect(
      pinPassage(owner.id, grimoire.id, counts.id, true),
    ).resolves.toBe("saved");
    await expect(
      pinPassage(owner.id, grimoire.id, quotes.id, true),
    ).resolves.toBe("saved");
    await expect(pinnedNames(owner, grimoire, all)).resolves.toStrictEqual([
      tasks.name,
      counts.name,
      quotes.name,
    ]);

    await expect(
      pinPassage(owner.id, grimoire.id, counts.id, true),
    ).resolves.toBe("unchanged");
    await expect(
      pinPassage(owner.id, grimoire.id, tasks.id, false),
    ).resolves.toBe("saved");
    await expect(
      pinPassage(owner.id, grimoire.id, ideas.id, false),
    ).resolves.toBe("unchanged");
    await expect(pinnedNames(owner, grimoire, all)).resolves.toStrictEqual([
      counts.name,
      quotes.name,
    ]);

    await expect(
      pinPassage(owner.id, grimoire.id, tasks.id, true),
    ).resolves.toBe("saved");
    await expect(pinnedNames(owner, grimoire, all)).resolves.toStrictEqual([
      counts.name,
      quotes.name,
      tasks.name,
    ]);
  });

  test("moves a pinned passage before another, or last", async () => {
    const owner = await testUser();
    const { grimoire, tasks, ideas, quotes, counts } =
      await grimoireOfFour(owner);
    const all = [tasks, ideas, quotes, counts];
    // Each pin goes after the one before it.
    await pinPassage(owner.id, grimoire.id, ideas.id, true);
    await pinPassage(owner.id, grimoire.id, quotes.id, true);
    await pinPassage(owner.id, grimoire.id, counts.id, true);

    await expect(
      placePinnedPassage(owner.id, grimoire.id, {
        passageId: counts.id,
        target: ideas.id,
      }),
    ).resolves.toBe("saved");
    await expect(pinnedNames(owner, grimoire, all)).resolves.toStrictEqual([
      tasks.name,
      counts.name,
      ideas.name,
      quotes.name,
    ]);

    await expect(
      placePinnedPassage(owner.id, grimoire.id, {
        passageId: tasks.id,
        target: undefined,
      }),
    ).resolves.toBe("saved");
    await expect(pinnedNames(owner, grimoire, all)).resolves.toStrictEqual([
      counts.name,
      ideas.name,
      quotes.name,
      tasks.name,
    ]);
  });

  test("shares row changes even when the pinned order stays the same", async () => {
    const owner = await testUser();
    const member = await testUser();
    const { grimoire, tasks, ideas, quotes } = await grimoireOfFour(owner);
    await addMember(owner, grimoire.id, member);
    await pinPassage(owner.id, grimoire.id, ideas.id, true);
    await pinPassage(owner.id, grimoire.id, quotes.id, true);

    await expect(
      doesWriteExpireRead(
        () => readPins(owner, grimoire),
        () =>
          placePinnedPassage(member.id, grimoire.id, {
            passageId: quotes.id,
            target: ideas.id,
            edge: "right",
          }),
      ),
    ).resolves.toBe(true);
    expect(pinRows(await readPins(owner, grimoire))).toStrictEqual([
      [tasks.id],
      [ideas.id, quotes.id],
    ]);

    await pinPassage(member.id, grimoire.id, ideas.id, false);

    expect(pinRows(await readPins(owner, grimoire))).toStrictEqual([
      [tasks.id],
      [quotes.id],
    ]);
  });

  test("won't move a passage that isn't pinned, or before one that isn't", async () => {
    const owner = await testUser();
    const { grimoire, tasks, ideas, quotes, counts } =
      await grimoireOfFour(owner);
    const all = [tasks, ideas, quotes, counts];
    await pinPassage(owner.id, grimoire.id, quotes.id, true);

    await expect(
      placePinnedPassage(owner.id, grimoire.id, {
        passageId: ideas.id,
        target: tasks.id,
      }),
    ).resolves.toBe("missing");
    await expect(
      placePinnedPassage(owner.id, grimoire.id, {
        passageId: quotes.id,
        target: counts.id,
      }),
    ).resolves.toBe("missing");
    await expect(pinnedNames(owner, grimoire, all)).resolves.toStrictEqual([
      tasks.name,
      quotes.name,
    ]);
  });

  test("a member's pins are the grimoire's, and expire what its owner reads", async () => {
    const owner = await testUser();
    const member = await testUser();
    const { grimoire, tasks, ideas, quotes, counts } =
      await grimoireOfFour(owner);
    await addMember(owner, grimoire.id, member);

    await expect(
      doesWriteExpireRead(
        () => readPins(owner, grimoire),
        () => pinPassage(member.id, grimoire.id, ideas.id, true),
      ),
    ).resolves.toBe(true);
    await expect(
      pinnedNames(owner, grimoire, [tasks, ideas, quotes, counts]),
    ).resolves.toStrictEqual([tasks.name, ideas.name]);
    await expect(
      doesWriteExpireRead(
        () => readPins(member, grimoire),
        () =>
          placePinnedPassage(owner.id, grimoire.id, {
            passageId: ideas.id,
            target: tasks.id,
          }),
      ),
    ).resolves.toBe(true);
    await expect(
      pinnedNames(member, grimoire, [tasks, ideas, quotes, counts]),
    ).resolves.toStrictEqual([ideas.name, tasks.name]);
  });

  test("another user can neither read nor change a grimoire's pins", async () => {
    const { her, other, otherData } = await twoUsers();
    const foreign = await otherData.grimoire();
    const { tasks, ideas } = await startingPassages(other.id, foreign.id);

    await expect(readPins(her, foreign)).resolves.toStrictEqual([]);
    await expect(
      changePassagePinAction({
        grimoireId: foreign.id,
        change: { kind: "pin", id: ideas.id, pinned: true },
      }),
    ).resolves.toStrictEqual({ kind: "problem" });
    await expect(
      changePassagePinAction({
        grimoireId: foreign.id,
        change: { kind: "move", id: tasks.id },
      }),
    ).resolves.toStrictEqual({ kind: "problem" });
    await expect(readPins(other, foreign)).resolves.toStrictEqual([
      { id: tasks.id, row: null },
    ]);
  });
});
