import { asc, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  inTurn,
  lockAccount,
  writeOnceRemoved,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addMember, ownerWithTwoGoals } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { GOAL_ID, type GoalId } from "@/domain/shared/ids.ts";
import {
  pinGoal,
  placeGoalPin,
  setGoalPinPassages,
} from "@/server/features/goals/goal-pin-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalPins } from "@/server/shared/db/tables/goal-pins.ts";

const LOCK_READ_WRITE = 3;
const THREE_PINS = 3;
const MANY_PINS = 8;

async function pinnedIds(user: User): Promise<GoalId[]> {
  const pins = await getDb()
    .select({ id: goalPins.goalId })
    .from(goalPins)
    .where(eq(goalPins.userId, user.id))
    .orderBy(asc(goalPins.position));
  return pins.map(({ id }) => GOAL_ID.parse(id));
}

async function pinnedGoals(
  count: number,
): Promise<{ readonly user: User; readonly ids: readonly GoalId[] }> {
  const user = await testUser();
  const data = testData(user);
  const made = await Promise.all(Array.from({ length: count }, () => data.goal()));
  await Promise.all(made.map(({ id }) => pinGoal(user.id, id, true)));
  return { user, ids: await pinnedIds(user) };
}

describe("a goal pin change", () => {
  test("locks, reads, then writes once, however many pins there are", async () => {
    const { user, ids } = await pinnedGoals(MANY_PINS);
    const [first] = ids;
    const last = ids.at(-1);
    requireTestCondition(first !== undefined && last !== undefined, "Goals are pinned");
    const passages = await readPassages(user.id, first);
    const chosen = passages.map(({ id }) => id);

    await expect(
      statementsOf(() => placeGoalPin(user.id, { goalId: last, target: first })),
    ).resolves.toHaveLength(LOCK_READ_WRITE);
    await expect(
      statementsOf(() => setGoalPinPassages(user.id, first, chosen)),
    ).resolves.toHaveLength(LOCK_READ_WRITE);
    await expect(statementsOf(() => pinGoal(user.id, first, false))).resolves.toHaveLength(
      LOCK_READ_WRITE,
    );
    await expect(statementsOf(() => pinGoal(user.id, first, true))).resolves.toHaveLength(
      LOCK_READ_WRITE,
    );
    await expect(pinnedIds(user)).resolves.toStrictEqual([last, ...ids.slice(1, -1), first]);
  });

  test("pins made at once each take a place of their own", async () => {
    const { user, ids } = await pinnedGoals(MANY_PINS);
    const rows = await getDb()
      .select({ position: goalPins.position })
      .from(goalPins)
      .where(eq(goalPins.userId, user.id));

    expect(ids).toHaveLength(MANY_PINS);
    expect(new Set(rows.map(({ position }) => position)).size).toBe(MANY_PINS);
  });

  test("a move that waits for an unpin doesn't use the pin it removed", async () => {
    const { user, ids } = await pinnedGoals(THREE_PINS);
    const [first, second, third] = ids;
    requireTestCondition(
      first !== undefined && second !== undefined && third !== undefined,
      "Goals are pinned",
    );

    await expect(
      inTurn(
        (tx) => lockAccount(tx, user.id),
        () => pinGoal(user.id, first, false),
        () => placeGoalPin(user.id, { goalId: third, target: first }),
        () => placeGoalPin(user.id, { goalId: third, target: second }),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "saved" } },
      { status: "fulfilled", value: { kind: "missing" } },
      { status: "fulfilled", value: { kind: "saved" } },
    ]);
    await expect(pinnedIds(user)).resolves.toStrictEqual([third, second]);
  });

  test("a member removed while their change waits changes no pin", async () => {
    const { owner, first, second } = await ownerWithTwoGoals();
    const member = await testUser();
    await addMember(owner, first.id, member);
    await addMember(owner, second.id, member);
    await pinGoal(member.id, first.id, true);
    await pinGoal(member.id, second.id, true);

    await expect(
      writeOnceRemoved(member.id, first.id, () =>
        placeGoalPin(member.id, {
          goalId: second.id,
          target: first.id,
        }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);

    await addMember(owner, first.id, member);

    await expect(pinnedIds(member)).resolves.toStrictEqual([first.id, second.id]);

    await expect(
      writeOnceRemoved(member.id, second.id, () => placeGoalPin(member.id, { goalId: second.id })),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
    await expect(
      writeOnceRemoved(member.id, first.id, () => setGoalPinPassages(member.id, first.id, [])),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
  });
});
