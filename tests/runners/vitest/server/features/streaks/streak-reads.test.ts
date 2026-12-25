// Daily streaks, against the test database: a grimoire's history gives each
// task's check-off dates in its owner's time zone, and Home shows them.

import { describe, expect, test } from "vitest";
import { readStreakGrimoires } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import {
  addedAt,
  NOW,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import {
  historyOf,
  morningTasks,
  recurringTasksOf,
  STREAKS_ADDED,
  streakAt,
  TOKYO,
  TOKYO_MIDNIGHT,
} from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { matching } from "#tests/runners/vitest/shared/matchers.mts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { MS_PER_DAY } from "@/constants/shared/time.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";

// Kiritimati is 14 hours ahead of UTC, so the midnight that starts its 11
// March is 10:00 UTC on the 10th.
const KIRITIMATI = "Pacific/Kiritimati";
const KIRITIMATI_MIDNIGHT = new Date("2026-03-10T10:00:00Z");
// New York moves its clocks from 02:00 EST to 03:00 EDT on Sunday 8 March
// 2026, so that day lasts 23 hours, and the midnight that ends it is 04:00
// UTC on the 9th, not 05:00 as the midnight that started it was.
const NEW_YORK = "America/New_York";
const NEW_YORK_MONDAY = new Date("2026-03-09T04:00:00Z");

describe("a grimoire's streak history", () => {
  test("the history gives each task's check-off dates, and today, in the owner's time zone", async () => {
    const { owner, grimoire, stretch } = await morningTasks();
    const yesterday = new Date(NOW.getTime() - MS_PER_DAY);
    await addedAt(grimoire, STREAKS_ADDED, yesterday);
    const task = { id: stretch.id, number: stretch.taskNumber ?? 0 };
    await checkOffAt(owner, grimoire, task, {
      at: yesterday,
      timeZone: "UTC",
    });
    await checkOffAt(owner, grimoire, task, { at: NOW, timeZone: "UTC" });

    await expect(historyOf(owner, grimoire, NOW)).resolves.toStrictEqual({
      today: "2026-03-10",
      timeZone: "UTC",
      checkOffs: matching.arrayContaining([
        { number: stretch.taskNumber, dates: ["2026-03-09", "2026-03-10"] },
      ]),
    });
    await expect(recurringTasksOf(owner, grimoire, NOW)).resolves.toStrictEqual(
      [
        {
          number: stretch.taskNumber,
          text: "Stretch",
          cadence: "daily",
          done: true,
          createdAt: STREAKS_ADDED,
          recurringSince: yesterday,
        },
      ],
    );
  });

  // Each task is checked off at the instants in checkOffs, and read just before
  // the midnight that ends its period and at it. The next check-off comes at
  // the instant again, and the last read at last.at.
  test.for([
    {
      name: "a daily task resets at the owner's midnight, not UTC's",
      zone: TOKYO,
      cadence: "daily",
      // Noon on the 10th in Tokyo.
      checkOffs: ["2026-03-10T03:00:00Z"],
      // This midnight and the instant before it fall on the 10th in UTC.
      midnight: TOKYO_MIDNIGHT,
      before: { today: "2026-03-10", dates: ["2026-03-10"] },
      after: "2026-03-11",
      // Half past midnight on the 11th in Tokyo, still the 10th in UTC.
      again: "2026-03-10T15:30:00Z",
      last: { at: "2026-03-10T15:30:00Z", today: "2026-03-11" },
    },
    {
      name: "a daily task resets at the owner's midnight, 14 hours before UTC's",
      zone: KIRITIMATI,
      cadence: "daily",
      // 22:00 on the 10th in Kiritimati, and 08:00 on the 10th in UTC.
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
      // Noon on Saturday 7 March, EST, and on Sunday 8 March, EDT.
      checkOffs: ["2026-03-07T17:00:00Z", "2026-03-08T16:00:00Z"],
      midnight: NEW_YORK_MONDAY,
      before: { today: "2026-03-08", dates: ["2026-03-07", "2026-03-08"] },
      after: "2026-03-09",
      // Half past midnight on Monday, EDT, which would be Sunday in EST.
      again: "2026-03-09T04:30:00Z",
      last: { at: "2026-03-09T04:30:00Z", today: "2026-03-09" },
    },
    {
      name: "a weekly task resets at the owner's Monday midnight",
      zone: NEW_YORK,
      cadence: "weekly",
      // Noon on Sunday 8 March, EDT, the last day of its week.
      checkOffs: ["2026-03-08T16:00:00Z"],
      midnight: NEW_YORK_MONDAY,
      before: { today: "2026-03-08", dates: ["2026-03-08"] },
      after: "2026-03-09",
      again: "2026-03-09T04:00:00Z",
      // It stays done until the Sunday of its new week.
      last: { at: "2026-03-15T16:00:00Z", today: "2026-03-15" },
    },
  ] as const)("$name", async (row) => {
    const { zone, midnight, before, after, again, last } = row;
    const { owner, grimoire, stretch } = await morningTasks(row.cadence);

    await expect(saveTimeZone(owner.id, zone)).resolves.toBe("saved");

    await addedAt(grimoire, STREAKS_ADDED);
    const task = taskIdentity(stretch);
    const moments = row.checkOffs.map((at) => ({
      at: new Date(at),
      timeZone: zone,
    }));
    await checkOffAt(owner, grimoire, task, ...moments);

    await expect(
      streakAt(owner, grimoire, new Date(midnight.getTime() - 1)),
    ).resolves.toStrictEqual({ ...before, done: true });
    await expect(streakAt(owner, grimoire, midnight)).resolves.toStrictEqual({
      today: after,
      dates: before.dates,
      done: false,
    });

    await checkOffAt(owner, grimoire, task, {
      at: new Date(again),
      timeZone: zone,
    });

    await expect(
      streakAt(owner, grimoire, new Date(last.at)),
    ).resolves.toStrictEqual({
      today: last.today,
      dates: [...before.dates, after],
      done: true,
    });
  });

  test("a member reads the owner's history, with the member's check-offs, and a stranger reads none", async () => {
    const { owner, grimoire, stretch } = await morningTasks();
    const [member, stranger] = [await testUser(), await testUser()];
    await addMember(owner, grimoire.id, member);
    await addedAt(grimoire, STREAKS_ADDED);
    const task = { id: stretch.id, number: stretch.taskNumber ?? 0 };
    await checkOffAt(owner, grimoire, task, {
      at: new Date(NOW.getTime() - MS_PER_DAY),
      timeZone: "UTC",
    });
    await checkOffAt(member, grimoire, task, { at: NOW, timeZone: "UTC" });

    const history = await historyOf(member, grimoire, NOW);

    expect(history?.checkOffs).toContainEqual({
      number: stretch.taskNumber,
      dates: ["2026-03-09", "2026-03-10"],
    });
    await expect(historyOf(stranger, grimoire, NOW)).resolves.toBeUndefined();
    await expect(
      recurringTasksOf(stranger, grimoire, NOW),
    ).resolves.toStrictEqual([]);
  });
});

describe("the streaks Home reads", () => {
  test("reads each Active grimoire open to the user with a recurring task for Home", async () => {
    const { owner, grimoire, stretch } = await morningTasks();
    const [member, stranger] = [await testUser(), await testUser()];
    await addMember(owner, grimoire.id, member);
    // A grimoire without a recurring task has no streaks to show.
    await testData(owner).grimoire("Errands");

    const now = new Date();
    const [read] = await readStreakGrimoires(member.id, now);

    await expect(readStreakGrimoires(owner.id, now)).resolves.toStrictEqual([
      read,
    ]);
    expect(read).toStrictEqual({
      grimoire: { id: grimoire.id, name: "Morning" },
      history: matching.objectContaining({ timeZone: "UTC" }),
      tasks: [matching.objectContaining({ number: stretch.taskNumber })],
    });
    await expect(readStreakGrimoires(stranger.id, now)).resolves.toStrictEqual(
      [],
    );
  });

  test("the first recurring task in an empty grimoire expires the read", async () => {
    const { owner, grimoire } = await morningTasks();
    const member = await testUser();
    const empty = await testData(owner).grimoire("Errands");
    await addMember(owner, empty.id, member);

    await expect(
      doesWriteExpireRead(
        () => readStreakGrimoires(owner.id),
        () => testData(member).task(empty, "Post letters", "daily"),
      ),
    ).resolves.toBe(true);
    expect(
      (await readStreakGrimoires(owner.id)).map((read) => read.grimoire.id),
    ).toStrictEqual([grimoire.id, empty.id]);
  });

  test("reads each grimoire's days in its own owner's time zone", async () => {
    const [first, second] = [await morningTasks(), await morningTasks()];
    await saveTimeZone(second.owner.id, "Asia/Tokyo");
    await addMember(second.owner, second.grimoire.id, first.owner);
    // 20:00 on 10 March in UTC is 05:00 on 11 March in Tokyo.
    const evening = new Date("2026-03-10T20:00:00Z");
    await Promise.all(
      [first, second].map(({ owner, grimoire, stretch }) =>
        checkOffAt(owner, grimoire, taskIdentity(stretch), {
          at: evening,
          timeZone: "UTC",
        }),
      ),
    );

    const read = await readStreakGrimoires(first.owner.id, evening);

    expect(
      read.map(({ grimoire, history }) => ({ id: grimoire.id, ...history })),
    ).toStrictEqual([
      {
        id: first.grimoire.id,
        timeZone: "UTC",
        today: "2026-03-10",
        checkOffs: [
          { number: first.stretch.taskNumber, dates: ["2026-03-10"] },
        ],
      },
      {
        id: second.grimoire.id,
        timeZone: "Asia/Tokyo",
        today: "2026-03-11",
        checkOffs: [
          { number: second.stretch.taskNumber, dates: ["2026-03-11"] },
        ],
      },
    ]);
  });
});
