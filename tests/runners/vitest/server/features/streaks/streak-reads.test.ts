import { describe, expect, test } from "vitest";
import { readHabitGoals } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { addedAt, NOW } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import {
  checkOffDays,
  habitGoalOf,
  morningTasks,
  STREAKS_ADDED,
  streakAt,
  TOKYO,
  TOKYO_MIDNIGHT,
} from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { MS_PER_DAY } from "@/shared/constants/time.ts";
import { localDate } from "@/shared/local-date.ts";

const KIRITIMATI = "Pacific/Kiritimati";
const KIRITIMATI_MIDNIGHT = new Date("2026-03-10T10:00:00Z");
const NEW_YORK = "America/New_York";
const NEW_YORK_MONDAY = new Date("2026-03-09T04:00:00Z");

describe("a goal's streak history", () => {
  test("each habit has its check-offs, and today's date, in the owner's time zone", async () => {
    const { owner, goal, stretch } = await morningTasks();
    const yesterday = new Date(NOW.getTime() - MS_PER_DAY);
    await addedAt(goal, STREAKS_ADDED, yesterday);
    const task = { id: stretch.id, number: stretch.taskNumber ?? 0 };
    await checkOffAt(owner, goal, task, {
      at: yesterday,
      timeZone: "UTC",
    });
    await checkOffAt(owner, goal, task, { at: NOW, timeZone: "UTC" });

    await expect(habitGoalOf(owner, goal, NOW)).resolves.toStrictEqual({
      goal: { id: goal.id, name: "Morning" },
      today: "2026-03-10",
      habits: [
        {
          habit: {
            id: stretch.id,
            taskNumber: stretch.taskNumber,
            text: "Stretch",
            recurring: true,
            days: EVERY_DAY,
            aimTimes: 1,
            cadence: "daily",
            timesToday: 1,
            timesInPeriod: 1,
            checkedOff: true,
            createdAt: STREAKS_ADDED,
            label: null,
          },
          since: "2026-03-09",
          days: [
            { date: "2026-03-09", times: 1 },
            { date: "2026-03-10", times: 1 },
          ],
          earlier: { before: "2026-03-04", length: 0 },
        },
      ],
    });
  });

  test.for([
    {
      name: "a habit for the day resets at the owner's midnight, not UTC's",
      zone: TOKYO,
      cadence: "daily",
      checkOffs: ["2026-03-10T03:00:00Z"],
      midnight: TOKYO_MIDNIGHT,
      before: { today: "2026-03-10", dates: ["2026-03-10"] },
      after: "2026-03-11",
      again: "2026-03-10T15:30:00Z",
      last: { at: "2026-03-10T15:30:00Z", today: "2026-03-11" },
    },
    {
      name: "a habit for the day resets at the owner's midnight, 14 hours before UTC's",
      zone: KIRITIMATI,
      cadence: "daily",
      checkOffs: ["2026-03-10T08:00:00Z"],
      midnight: KIRITIMATI_MIDNIGHT,
      before: { today: "2026-03-10", dates: ["2026-03-10"] },
      after: "2026-03-11",
      again: "2026-03-10T10:30:00Z",
      last: { at: "2026-03-10T10:30:00Z", today: "2026-03-11" },
    },
    {
      name: "the day the clocks change ends at the owner's midnight",
      zone: NEW_YORK,
      cadence: "daily",
      checkOffs: ["2026-03-07T17:00:00Z", "2026-03-08T16:00:00Z"],
      midnight: NEW_YORK_MONDAY,
      before: { today: "2026-03-08", dates: ["2026-03-07", "2026-03-08"] },
      after: "2026-03-09",
      again: "2026-03-09T04:30:00Z",
      last: { at: "2026-03-09T04:30:00Z", today: "2026-03-09" },
    },
    {
      name: "a habit for the week resets at the owner's Monday midnight",
      zone: NEW_YORK,
      cadence: "weekly",
      checkOffs: ["2026-03-08T16:00:00Z"],
      midnight: NEW_YORK_MONDAY,
      before: { today: "2026-03-08", dates: ["2026-03-08"] },
      after: "2026-03-09",
      again: "2026-03-09T04:00:00Z",
      last: { at: "2026-03-14T16:00:00Z", today: "2026-03-14" },
    },
  ] as const)("$name", async (row) => {
    const { zone, midnight, before, after, again, last } = row;
    const { owner, goal, stretch } = await morningTasks(row.cadence);

    await expect(saveTimeZone(owner.id, zone)).resolves.toStrictEqual({ kind: "saved" });

    await addedAt(goal, STREAKS_ADDED);
    const task = taskIdentity(stretch);
    const moments = row.checkOffs.map((at) => ({
      at: new Date(at),
      timeZone: zone,
    }));
    await checkOffAt(owner, goal, task, ...moments);

    await expect(streakAt(owner, goal, new Date(midnight.getTime() - 1))).resolves.toStrictEqual({
      ...before,
      done: true,
    });
    await expect(streakAt(owner, goal, midnight)).resolves.toStrictEqual({
      today: after,
      dates: before.dates,
      done: false,
    });

    await checkOffAt(owner, goal, task, {
      at: new Date(again),
      timeZone: zone,
    });

    await expect(streakAt(owner, goal, new Date(last.at))).resolves.toStrictEqual({
      today: last.today,
      dates: [...before.dates, after],
      done: true,
    });
  });

  test("a member reads the owner's history, with the member's check-offs, and a stranger reads none", async () => {
    const { owner, goal, stretch } = await morningTasks();
    const [member, stranger] = [await testUser(), await testUser()];
    await addMember(owner, goal.id, member);
    await addedAt(goal, STREAKS_ADDED);
    const task = { id: stretch.id, number: stretch.taskNumber ?? 0 };
    await checkOffAt(owner, goal, task, {
      at: new Date(NOW.getTime() - MS_PER_DAY),
      timeZone: "UTC",
    });
    await checkOffAt(member, goal, task, { at: NOW, timeZone: "UTC" });

    await expect(checkOffDays(member, goal, task.number)).resolves.toStrictEqual([
      { date: "2026-03-09", times: 1 },
      { date: "2026-03-10", times: 1 },
    ]);
    await expect(habitGoalOf(stranger, goal, NOW)).resolves.toBeUndefined();
  });
});

describe("the streaks Home reads", () => {
  test("reads each Active goal open to the user with a habit for Home", async () => {
    const { owner, goal, stretch } = await morningTasks();
    const [member, stranger] = [await testUser(), await testUser()];
    await addMember(owner, goal.id, member);
    await testData(owner).goal("Errands");

    const now = new Date();
    const [read] = await readHabitGoals(member.id, now);

    await expect(readHabitGoals(owner.id, now)).resolves.toStrictEqual([read]);
    expect(read).toStrictEqual({
      goal: { id: goal.id, name: "Morning" },
      today: localDate(now, "UTC"),
      habits: [
        expect.objectContaining({
          habit: expect.objectContaining({ taskNumber: stretch.taskNumber }),
        }),
      ],
    });
    await expect(readHabitGoals(stranger.id, now)).resolves.toStrictEqual([]);
  });

  test("the first recurring task in an empty goal expires the read", async () => {
    const { owner, goal } = await morningTasks();
    const member = await testUser();
    const empty = await testData(owner).goal("Errands");
    await addMember(owner, empty.id, member);

    await expect(
      doesWriteExpireRead(
        () => readHabitGoals(owner.id),
        () => testData(member).task(empty, "Post letters", "daily"),
      ),
    ).resolves.toBe(true);
    expect((await readHabitGoals(owner.id)).map((read) => read.goal.id)).toStrictEqual([
      goal.id,
      empty.id,
    ]);
  });

  test("reads each goal's days in its own owner's time zone", async () => {
    const [first, second] = [await morningTasks(), await morningTasks()];
    await saveTimeZone(second.owner.id, "Asia/Tokyo");
    await addMember(second.owner, second.goal.id, first.owner);
    const evening = new Date("2026-03-10T20:00:00Z");
    await Promise.all(
      [first, second].map(({ owner, goal, stretch }) =>
        checkOffAt(owner, goal, taskIdentity(stretch), {
          at: evening,
          timeZone: "UTC",
        }),
      ),
    );

    const read = await readHabitGoals(first.owner.id, evening);

    expect(
      read.map(({ goal, today, habits }) => ({
        id: goal.id,
        today,
        days: habits.map(({ days }) => days),
      })),
    ).toStrictEqual([
      {
        id: first.goal.id,
        today: "2026-03-10",
        days: [[{ date: "2026-03-10", times: 1 }]],
      },
      {
        id: second.goal.id,
        today: "2026-03-11",
        days: [[{ date: "2026-03-11", times: 1 }]],
      },
    ]);
  });
});
