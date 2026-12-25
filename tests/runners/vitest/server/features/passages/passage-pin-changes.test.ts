// What a passage's pin change sends to the database, and what it saves when
// its member is removed, or another pin changes, while it waits.
import { describe, expect, test } from "vitest";
import {
  inTurn,
  lockGrimoire,
  writeOnceRemoved,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { expiredReads } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { samplePassageId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import {
  pinPassage,
  placePinnedPassage,
} from "@/server/features/passages/passage-pin-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { readPins } from "./passage-pins-test-kit.ts";

const MANY_PASSAGES = 8;

async function pinnedIds(
  user: User,
  grimoireId: GrimoireId,
): Promise<PassageId[]> {
  return (await readPins(user, grimoireId)).map(({ id }) => id);
}

interface PinnedPassages {
  readonly owner: User;
  readonly grimoireId: GrimoireId;
  readonly first: PassageId;
  readonly last: PassageId;
}

// A grimoire with count more passages than it starts with, all of them pinned.
async function pinnedPassages(count: number): Promise<PinnedPassages> {
  const owner = await testUser();
  const { id: grimoireId } = await testData(owner).grimoire();
  await Promise.all(
    Array.from({ length: count }, (_, index) =>
      savePassage(owner.id, grimoireId, {
        name: `Passage ${index}`,
        type: "task",
      }),
    ),
  );
  const passages = await readPassages(owner.id, grimoireId);
  await Promise.all(
    passages.map(({ id }) => pinPassage(owner.id, grimoireId, id, true)),
  );
  const pinned = await pinnedIds(owner, grimoireId);
  const [first] = pinned;
  const last = pinned.at(-1);
  requireTestCondition(
    first !== undefined && last !== undefined && pinned.length === count + 2,
    "Every passage is pinned",
  );
  return { owner, grimoireId, first, last };
}

describe("a passage pin change", () => {
  test("for a passage that is gone expires the user's own reads", async () => {
    const [owner, member] = [await testUser(), await testUser()];
    const { id: grimoireId } = await testData(owner).grimoire();
    await addMember(owner, grimoireId, member);

    await expect(
      expiredReads(
        async () => {
          await expect(
            pinPassage(owner.id, grimoireId, samplePassageId(), true),
          ).resolves.toBe("missing");
        },
        () => readPins(owner, grimoireId),
        () => readPins(member, grimoireId),
      ),
    ).resolves.toStrictEqual([true, false]);
  });

  test("takes as many statements in a large grimoire as in a small one", async () => {
    // How many statements a move, an unpin and a pin take.
    async function statementCounts(count: number): Promise<number[]> {
      const { owner, grimoireId, first, last } = await pinnedPassages(count);
      const move = await statementsOf(() =>
        placePinnedPassage(owner.id, grimoireId, {
          passageId: last,
          target: first,
        }),
      );
      const unpin = await statementsOf(() =>
        pinPassage(owner.id, grimoireId, first, false),
      );
      const pin = await statementsOf(() =>
        pinPassage(owner.id, grimoireId, first, true),
      );
      const pinned = await pinnedIds(owner, grimoireId);

      expect(pinned).toHaveLength(count + 2);
      expect([pinned[0], pinned.at(-1)]).toStrictEqual([last, first]);
      return [move.length, unpin.length, pin.length];
    }

    const small = await statementCounts(0);

    await expect(statementCounts(MANY_PASSAGES)).resolves.toStrictEqual(small);
  });

  test("a move that waits for an unpin doesn't use the pin it removed", async () => {
    const { owner, grimoireId, first, last } = await pinnedPassages(1);
    const [, second] = await pinnedIds(owner, grimoireId);
    requireTestCondition(second !== undefined, "Three passages are pinned");

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, grimoireId),
        () => pinPassage(owner.id, grimoireId, first, false),
        () =>
          placePinnedPassage(owner.id, grimoireId, {
            passageId: last,
            target: first,
          }),
        () =>
          placePinnedPassage(owner.id, grimoireId, {
            passageId: last,
            target: second,
          }),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: "saved" },
      { status: "fulfilled", value: "missing" },
      { status: "fulfilled", value: "saved" },
    ]);
    await expect(pinnedIds(owner, grimoireId)).resolves.toStrictEqual([
      last,
      second,
    ]);
  });

  test("a member removed while their move waits moves nothing", async () => {
    const { owner, grimoireId, first, last } = await pinnedPassages(0);
    const member = await testUser();
    await addMember(owner, grimoireId, member);

    await expect(
      writeOnceRemoved(member.id, grimoireId, () =>
        placePinnedPassage(member.id, grimoireId, {
          passageId: last,
          target: first,
        }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);

    await addMember(owner, grimoireId, member);

    // This pin is last already, so the move has nothing to write.
    await expect(
      writeOnceRemoved(member.id, grimoireId, () =>
        placePinnedPassage(member.id, grimoireId, { passageId: last }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);
    await expect(pinnedIds(owner, grimoireId)).resolves.toStrictEqual([
      first,
      last,
    ]);
  });
});
