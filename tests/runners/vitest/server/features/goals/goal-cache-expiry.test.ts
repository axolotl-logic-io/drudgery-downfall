import { sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  listGoals,
  listPendingGoals,
  readGoalEntries,
} from "#tests/runners/vitest/server/shared/goal-list-test-kit.ts";
import { readHabitGoals } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import {
  type CacheLifeProfile,
  doesWriteExpireRead,
  lifetimesOf,
} from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { MOTIVATION } from "#tests/shared/create-goal-test-kit.ts";
import { addInvitee, sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  listGoalPeople,
  readTasksNow,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { GOAL_NAME } from "@/domain/features/goals/goal-name.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { saveTimeZone, saveUserName } from "@/server/features/accounts/user-writes.ts";
import { readActiveGoalCount } from "@/server/features/goals/active-goal-reads.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { changeGoalDetails, changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { removeFromGoal } from "@/server/features/goals/membership-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { secondsToMidnight } from "@/server/shared/db/goal-read-cache.ts";
import { SECONDS_PER_DAY } from "@/shared/constants/time.ts";

const GOALS_OVER_TAG_LIMIT = 128;

async function tasksPassageOf(user: UserId, goal: Goal): Promise<PassageId> {
  return (await startingPassages(user, goal.id)).tasks.id;
}

function doesEndWithinDay(profile: CacheLifeProfile): boolean {
  if (typeof profile !== "object") {
    return false;
  }
  return profile.expire !== undefined && profile.expire <= SECONDS_PER_DAY;
}

describe("a shared goal's kept reads", () => {
  test("a member's task expires the owner's passages and Goals", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");
    const passageId = await tasksPassageOf(member.id, goal);

    await expect(
      doesWriteExpireRead(
        () => Promise.all([readTasksNow(owner.id, goal.id, passageId), readGoalEntries(owner.id)]),
        () =>
          writePassageContents(member.id, goal.id, passageId, {
            kind: "add",
            text: "Sweep",
          }),
      ),
    ).resolves.toBe(true);
    expect(
      (await readTasksNow(owner.id, goal.id, passageId)).map(({ text }) => text),
    ).toStrictEqual(["Sweep"]);
  });

  test("the owner's rename expires the member's goal and Goals", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");

    await expect(
      doesWriteExpireRead(
        () => Promise.all([getGoal(member.id, goal.id), listGoals(member.id)]),
        () =>
          changeGoalDetails(owner.id, goal.id, {
            name: GOAL_NAME.parse("Owl roost"),
            motivation: MOTIVATION,
          }),
      ),
    ).resolves.toBe(true);
    expect((await getGoal(member.id, goal.id))?.name).toBe("Owl roost");
  });

  test("a member who completes or restores the goal expires the owner's active count", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");

    for (const [status, active] of [
      ["completed", 0],
      ["active", 1],
    ] as const) {
      await expect(
        doesWriteExpireRead(
          () => readActiveGoalCount(owner.id),
          () => changeGoalStatus(member.id, goal.id, status),
        ),
      ).resolves.toBe(true);
      await expect(readActiveGoalCount(owner.id)).resolves.toBe(active);
    }
  });

  test("a removal expires the removed member's reads, which then find nothing", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");
    const passageId = await tasksPassageOf(member.id, goal);

    await expect(
      doesWriteExpireRead(
        () =>
          Promise.all([
            getGoal(member.id, goal.id),
            listGoals(member.id),
            readTasksNow(member.id, goal.id, passageId),
          ]),
        () =>
          removeFromGoal(owner.id, {
            goalId: goal.id,
            person: member.id,
          }),
      ),
    ).resolves.toBe(true);
    await expect(getGoal(member.id, goal.id)).resolves.toBeUndefined();
    expect((await listGoals(member.id)).map(({ id }) => id)).not.toContain(goal.id);
    await expect(readTasksNow(member.id, goal.id, passageId)).resolves.toStrictEqual([]);
  });

  test("a removal expires Goals for a member with more goals than cache tags", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");
    await Promise.all(Array.from({ length: GOALS_OVER_TAG_LIMIT }, () => testData(member).goal()));

    await expect(
      doesWriteExpireRead(
        () => listGoals(member.id),
        () =>
          changeGoalDetails(owner.id, goal.id, {
            name: GOAL_NAME.parse("Owl roost"),
            motivation: MOTIVATION,
          }),
      ),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(
        () => listGoals(member.id),
        () =>
          removeFromGoal(owner.id, {
            goalId: goal.id,
            person: member.id,
          }),
      ),
    ).resolves.toBe(true);
    expect((await listGoals(member.id)).map(({ id }) => id)).not.toContain(goal.id);
  });

  test("an invitation expires the invitee's pending goals, and opens nothing else", async () => {
    const [owner, invitee] = [await testUser(), await testUser()];
    const goal = await testData(owner).goal("Fox den");

    await expect(
      doesWriteExpireRead(
        () => listPendingGoals(invitee.id),
        () => addInvitee(owner, goal.id, invitee),
      ),
    ).resolves.toBe(true);
    expect((await listPendingGoals(invitee.id)).map(({ goalId }) => goalId)).toStrictEqual([
      goal.id,
    ]);
    await expect(getGoal(invitee.id, goal.id)).resolves.toBeUndefined();
    await expect(listGoalPeople(invitee.id, goal.id)).resolves.toBeUndefined();
  });

  test("a member's new name expires the owner's Members page", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");

    await expect(
      doesWriteExpireRead(
        () => listGoalPeople(owner.id, goal.id),
        () => saveUserName(member.id, "Wren"),
      ),
    ).resolves.toBe(true);
    expect(
      (await listGoalPeople(owner.id, goal.id))?.members.map(({ displayName }) => displayName),
    ).toStrictEqual(["Wren"]);
  });

  test("the owner's time zone expires the member's counts of today", async () => {
    const { owner, member } = await sharedGoal("Fox den");

    await expect(
      doesWriteExpireRead(
        () => Promise.all([readGoalEntries(member.id), readHabitGoals(member.id)]),
        () => saveTimeZone(owner.id, "Asia/Tokyo"),
      ),
    ).resolves.toBe(true);
  });

  test("taking back a check-off expires the experience of whoever gained it", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");
    const task = await testData(owner).task(goal, "Sweep");
    const passageId = await tasksPassageOf(owner.id, goal);
    await writePassageContents(member.id, goal.id, passageId, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });

    await expect(
      doesWriteExpireRead(
        () => readExperience(member.id),
        () =>
          writePassageContents(owner.id, goal.id, passageId, {
            kind: "check",
            id: task.id,
            checkedOff: false,
          }),
      ),
    ).resolves.toBe(true);
    expect((await readExperience(member.id)).counts["checking-off"]).toBe(0);
  });

  test.for([
    ["2027-03-14T05:30:00Z", "22:30:00"],
    ["2027-11-07T04:30:00Z", "24:30:00"],
    ["2027-06-01T04:30:00Z", "23:30:00"],
  ] as const)("from %s, midnight in New York is %s away", async ([now, left]) => {
    const timeZone = sql`'America/New_York'`;
    const seconds = secondsToMidnight(databaseInstant(new Date(now)), timeZone);
    const result = await getDb().execute<Record<string, unknown>>(
      sql`select make_interval(secs => ${seconds})::text as "left"`,
    );

    expect(result.rows).toStrictEqual([{ left }]);
  });

  test("the reads of Goals and the streaks, which count today, are kept no later than the next midnight", async () => {
    const { member } = await sharedGoal("Fox den");

    const reads = [
      (): Promise<unknown> => readGoalEntries(member.id),
      (): Promise<unknown> => readHabitGoals(member.id),
    ];
    const lifetimes = await lifetimesOf(() => Promise.all(reads.map((read) => read())));

    expect(lifetimes).toHaveLength(reads.length);
    expect(lifetimes.every(doesEndWithinDay)).toBe(true);
  });
});
