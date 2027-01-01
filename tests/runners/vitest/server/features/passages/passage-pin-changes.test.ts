import { describe, expect, test } from "vitest";
import {
  inTurn,
  lockGoal,
  writeOnceRemoved,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { expiredReads } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { samplePassageId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { pinPassage, placePinnedPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { readPins } from "./passage-pins-test-kit.ts";

const MANY_PASSAGES = 8;
const COLLECTIONS = 3;

async function pinnedIds(user: User, goalId: GoalId): Promise<PassageId[]> {
  return (await readPins(user, goalId)).map(({ id }) => id);
}

interface PinnedPassages {
  readonly owner: User;
  readonly goalId: GoalId;
  readonly first: PassageId;
  readonly last: PassageId;
}

async function pinnedPassages(count: number): Promise<PinnedPassages> {
  const owner = await testUser();
  const { id: goalId } = await testData(owner).goal();
  await Promise.all(
    Array.from({ length: count }, (_, index) => testEssay(owner.id, goalId, `Essay ${index}`)),
  );
  const passages = await readPassages(owner.id, goalId);
  await Promise.all(passages.map(({ id }) => pinPassage(owner.id, goalId, id, true)));
  const pinned = await pinnedIds(owner, goalId);
  const [first] = pinned;
  const last = pinned.at(-1);
  requireTestCondition(
    first !== undefined && last !== undefined && pinned.length === count + COLLECTIONS,
    "Every passage is pinned",
  );
  return { owner, goalId, first, last };
}

describe("a passage pin change", () => {
  test("for a passage that is gone expires the user's own reads", async () => {
    const [owner, member] = [await testUser(), await testUser()];
    const { id: goalId } = await testData(owner).goal();
    await addMember(owner, goalId, member);

    await expect(
      expiredReads(
        async () => {
          await expect(
            pinPassage(owner.id, goalId, samplePassageId(), true),
          ).resolves.toStrictEqual({ kind: "missing" });
        },
        () => readPins(owner, goalId),
        () => readPins(member, goalId),
      ),
    ).resolves.toStrictEqual([true, false]);
  });

  test("takes as many statements in a large goal as in a small one", async () => {
    async function statementCounts(count: number): Promise<number[]> {
      const { owner, goalId, first, last } = await pinnedPassages(count);
      const move = await statementsOf(() =>
        placePinnedPassage(owner.id, goalId, {
          passageId: last,
          target: first,
        }),
      );
      const unpin = await statementsOf(() => pinPassage(owner.id, goalId, first, false));
      const pin = await statementsOf(() => pinPassage(owner.id, goalId, first, true));
      const pinned = await pinnedIds(owner, goalId);

      expect(pinned).toHaveLength(count + COLLECTIONS);
      expect([pinned[0], pinned.at(-1)]).toStrictEqual([last, first]);
      return [move.length, unpin.length, pin.length];
    }

    const small = await statementCounts(0);

    await expect(statementCounts(MANY_PASSAGES)).resolves.toStrictEqual(small);
  });

  test("a move that waits for an unpin doesn't use the pin it removed", async () => {
    const { owner, goalId, first, last } = await pinnedPassages(0);
    const [, second] = await pinnedIds(owner, goalId);
    requireTestCondition(second !== undefined, "Three passages are pinned");

    await expect(
      inTurn(
        (tx) => lockGoal(tx, goalId),
        () => pinPassage(owner.id, goalId, first, false),
        () =>
          placePinnedPassage(owner.id, goalId, {
            passageId: last,
            target: first,
          }),
        () =>
          placePinnedPassage(owner.id, goalId, {
            passageId: last,
            target: second,
          }),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "saved" } },
      { status: "fulfilled", value: { kind: "missing" } },
      { status: "fulfilled", value: { kind: "saved" } },
    ]);
    await expect(pinnedIds(owner, goalId)).resolves.toStrictEqual([last, second]);
  });

  test("a member removed while their move waits moves nothing", async () => {
    const { owner, goalId, first, last } = await pinnedPassages(0);
    const member = await testUser();
    const before = await pinnedIds(owner, goalId);
    await addMember(owner, goalId, member);

    await expect(
      writeOnceRemoved(member.id, goalId, () =>
        placePinnedPassage(member.id, goalId, {
          passageId: last,
          target: first,
        }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);

    await addMember(owner, goalId, member);

    await expect(
      writeOnceRemoved(member.id, goalId, () =>
        placePinnedPassage(member.id, goalId, { passageId: last }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
    await expect(pinnedIds(owner, goalId)).resolves.toStrictEqual(before);
  });
});
