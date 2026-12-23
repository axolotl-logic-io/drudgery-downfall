// Daily streaks, against the test database: a quest's history gives each
// task's check-off dates in its owner's time zone, and Home shows them.

import { describe, expect, test } from "vitest";
import { saveTimeZone } from "@/server/db/features/accounts/users-writes.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { matching } from "../../support/matchers.mts";
import {
  checkOffAt,
  taskIdentity,
} from "../../support/test-database/check-off-test-kit.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { readStreakGrimoires } from "../../support/test-database/home-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import {
  ADDED,
  addedAt,
  DAY_MS,
  historyOf,
  morning,
  morningTasks,
  NEW_YORK,
  NEW_YORK_MONDAY,
  NOW,
  recurringTasksOf,
  streakAt,
  TOKYO,
  TOKYO_MIDNIGHT,
} from "./streak-test-kit.ts";

describe("use_case_daily_streaks", () => {
  test("the history gives each task's check-off dates, and today, in the owner's time zone", async () => {
    const { owner, quest, stretch } = await morningTasks();
    await addedAt(quest, ADDED);
    const task = { id: stretch.id, number: stretch.taskNumber ?? 0 };
    await checkOffAt(owner, quest, task, {
      at: new Date(NOW.getTime() - DAY_MS),
      timeZone: "UTC",
    });
    await checkOffAt(owner, quest, task, { at: NOW, timeZone: "UTC" });

    await expect(historyOf(owner, quest, NOW)).resolves.toStrictEqual({
      today: "2026-03-10",
      timeZone: "UTC",
      checkOffs: matching.arrayContaining([
        { number: stretch.taskNumber, dates: ["2026-03-09", "2026-03-10"] },
      ]),
    });
    await expect(recurringTasksOf(owner, quest, NOW)).resolves.toStrictEqual([
      {
        number: stretch.taskNumber,
        text: "Stretch",
        cadence: "daily",
        done: true,
        createdAt: ADDED,
      },
    ]);
  });

  test("a task done today reads not done from the owner's midnight, not UTC's", async () => {
    const { owner, quest, stretch } = await morningTasks();

    await expect(saveTimeZone(owner.id, TOKYO)).resolves.toBe("saved");

    await addedAt(quest, ADDED);
    const task = { id: stretch.id, number: stretch.taskNumber ?? 0 };
    // Noon on the 10th in Tokyo.
    await checkOffAt(owner, quest, task, {
      at: new Date("2026-03-10T03:00:00Z"),
      timeZone: TOKYO,
    });

    // Both instants fall on the 10th in UTC.
    await expect(
      streakAt(owner, quest, new Date(TOKYO_MIDNIGHT.getTime() - 1)),
    ).resolves.toStrictEqual({
      today: "2026-03-10",
      dates: ["2026-03-10"],
      done: true,
    });
    await expect(streakAt(owner, quest, TOKYO_MIDNIGHT)).resolves.toStrictEqual(
      {
        today: "2026-03-11",
        dates: ["2026-03-10"],
        done: false,
      },
    );

    // Half past midnight on the 11th in Tokyo, still the 10th in UTC.
    const afterMidnight = new Date("2026-03-10T15:30:00Z");
    await checkOffAt(owner, quest, task, {
      at: afterMidnight,
      timeZone: TOKYO,
    });

    await expect(streakAt(owner, quest, afterMidnight)).resolves.toStrictEqual({
      today: "2026-03-11",
      dates: ["2026-03-10", "2026-03-11"],
      done: true,
    });
  });

  test("the day the clocks change ends at the owner's midnight", async () => {
    const { owner, quest, stretch } = await morningTasks();

    await expect(saveTimeZone(owner.id, NEW_YORK)).resolves.toBe("saved");

    await addedAt(quest, ADDED);
    const task = { id: stretch.id, number: stretch.taskNumber ?? 0 };
    // Noon on Saturday 7 March, EST, and on Sunday 8 March, EDT.
    await checkOffAt(owner, quest, task, {
      at: new Date("2026-03-07T17:00:00Z"),
      timeZone: NEW_YORK,
    });
    await checkOffAt(owner, quest, task, {
      at: new Date("2026-03-08T16:00:00Z"),
      timeZone: NEW_YORK,
    });

    await expect(
      streakAt(owner, quest, new Date(NEW_YORK_MONDAY.getTime() - 1)),
    ).resolves.toStrictEqual({
      today: "2026-03-08",
      dates: ["2026-03-07", "2026-03-08"],
      done: true,
    });
    await expect(
      streakAt(owner, quest, NEW_YORK_MONDAY),
    ).resolves.toStrictEqual({
      today: "2026-03-09",
      dates: ["2026-03-07", "2026-03-08"],
      done: false,
    });

    // Half past midnight on Monday, EDT, which would be Sunday in EST.
    const monday = new Date("2026-03-09T04:30:00Z");
    await checkOffAt(owner, quest, task, { at: monday, timeZone: NEW_YORK });

    await expect(streakAt(owner, quest, monday)).resolves.toStrictEqual({
      today: "2026-03-09",
      dates: ["2026-03-07", "2026-03-08", "2026-03-09"],
      done: true,
    });
  });

  test("a weekly task resets at the owner's Sunday midnight", async () => {
    const { owner, quest, stretch } = await morningTasks("weekly");

    await expect(saveTimeZone(owner.id, NEW_YORK)).resolves.toBe("saved");

    await addedAt(quest, ADDED);

    const task = { id: stretch.id, number: stretch.taskNumber ?? 0 };
    const sundayMidnight = new Date("2026-03-08T05:00:00Z");
    await checkOffAt(owner, quest, task, {
      at: new Date("2026-03-07T17:00:00Z"),
      timeZone: NEW_YORK,
    });

    await expect(
      streakAt(owner, quest, new Date(sundayMidnight.getTime() - 1)),
    ).resolves.toStrictEqual({
      today: "2026-03-07",
      dates: ["2026-03-07"],
      done: true,
    });
    await expect(streakAt(owner, quest, sundayMidnight)).resolves.toStrictEqual(
      {
        today: "2026-03-08",
        dates: ["2026-03-07"],
        done: false,
      },
    );

    await checkOffAt(owner, quest, task, {
      at: sundayMidnight,
      timeZone: NEW_YORK,
    });

    await expect(
      streakAt(owner, quest, NEW_YORK_MONDAY),
    ).resolves.toStrictEqual({
      today: "2026-03-09",
      dates: ["2026-03-07", "2026-03-08"],
      done: true,
    });
  });

  test("a member reads the owner's history, with the member's check-offs, and a stranger reads none", async () => {
    const { owner, quest, stretch } = await morningTasks();
    const [member, stranger] = [await testUser(), await testUser()];
    await addMember(owner, quest.id, member);
    await addedAt(quest, ADDED);
    const task = { id: stretch.id, number: stretch.taskNumber ?? 0 };
    await checkOffAt(owner, quest, task, {
      at: new Date(NOW.getTime() - DAY_MS),
      timeZone: "UTC",
    });
    await checkOffAt(member, quest, task, { at: NOW, timeZone: "UTC" });

    const history = await historyOf(member, quest, NOW);

    expect(history?.checkOffs).toContainEqual({
      number: stretch.taskNumber,
      dates: ["2026-03-09", "2026-03-10"],
    });
    await expect(historyOf(stranger, quest, NOW)).resolves.toBeUndefined();
    await expect(recurringTasksOf(stranger, quest, NOW)).resolves.toStrictEqual(
      [],
    );
  });
});

describe("use_case_home_streaks", () => {
  test("reads each Active quest open to the user with a recurring task for Home", async () => {
    const { owner, quest, stretch } = await morning();
    const [member, stranger] = [await testUser(), await testUser()];
    await addMember(owner, quest.id, member);
    // A quest without a recurring task has no streaks to show.
    await testData(owner).quest("Errands");

    const now = await testDatabaseTime();
    const [read] = await readStreakGrimoires(member.id, now);

    await expect(readStreakGrimoires(owner.id, now)).resolves.toStrictEqual([
      read,
    ]);
    expect(read).toStrictEqual({
      quest: { id: quest.id, name: "Morning" },
      history: matching.objectContaining({ timeZone: "UTC" }),
      tasks: [matching.objectContaining({ number: stretch.taskNumber })],
    });
    await expect(readStreakGrimoires(stranger.id, now)).resolves.toStrictEqual(
      [],
    );
  });

  test("the first recurring task in an empty grimoire expires the read", async () => {
    const { owner, quest } = await morningTasks();
    const member = await testUser();
    const empty = await testData(owner).quest("Errands");
    await addMember(owner, empty.id, member);

    await expect(
      doesWriteExpireRead(
        () => readStreakGrimoires(owner.id),
        () => testData(member).task(empty, "Post letters", "daily"),
      ),
    ).resolves.toBe(true);
    expect(
      (await readStreakGrimoires(owner.id)).map((read) => read.quest.id),
    ).toStrictEqual([quest.id, empty.id]);
  });

  test("reads each quest's days in its own owner's time zone", async () => {
    const [first, second] = [await morningTasks(), await morningTasks()];
    await saveTimeZone(second.owner.id, "Asia/Tokyo");
    await addMember(second.owner, second.quest.id, first.owner);
    // 20:00 on 10 March in UTC is 05:00 on 11 March in Tokyo.
    const evening = new Date("2026-03-10T20:00:00Z");
    await Promise.all(
      [first, second].map(({ owner, quest, stretch }) =>
        checkOffAt(owner, quest, taskIdentity(stretch), {
          at: evening,
          timeZone: "UTC",
        }),
      ),
    );

    const read = await readStreakGrimoires(first.owner.id, evening);

    expect(
      read.map(({ quest, history }) => ({ id: quest.id, ...history })),
    ).toStrictEqual([
      {
        id: first.quest.id,
        timeZone: "UTC",
        today: "2026-03-10",
        checkOffs: [
          { number: first.stretch.taskNumber, dates: ["2026-03-10"] },
        ],
      },
      {
        id: second.quest.id,
        timeZone: "Asia/Tokyo",
        today: "2026-03-11",
        checkOffs: [
          { number: second.stretch.taskNumber, dates: ["2026-03-11"] },
        ],
      },
    ]);
  });
});
