import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  addedAt,
  type Morning,
  NOW,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import {
  checkOffDates,
  historyOf,
  morningTasks,
  STREAKS_ADDED,
  streakAt,
  TOKYO,
  TOKYO_MIDNIGHT,
} from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import { addPeriods, periodOf } from "@/rules/features/streaks/streaks.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";
import { STREAK_TABLE_PERIODS } from "@/shared/constants/streaks.ts";
import { MS_PER_DAY } from "@/shared/constants/time.ts";
import { addDays, localDate } from "@/shared/local-date.ts";

const HUGE_NUMBER = 3_000_000_000;
const THURSDAY = 3;
const SUNDAY = 6;

async function mark(
  { owner, grimoire, stretch }: Morning,
  change: Omit<MarkChange, "number"> & Partial<MarkChange>,
  now: Date = NOW,
): ReturnType<typeof markTaskPeriod> {
  const number = stretch.taskNumber ?? 0;
  return await markTaskPeriod(
    owner.id,
    grimoire.id,
    { number, ...change },
    now,
  );
}

describe("marking days in Home's streaks", () => {
  test("marking an earlier date adds or takes back that day's check-off", async () => {
    const morning = await morningTasks();
    const { owner, grimoire, stretch } = morning;
    await addedAt(grimoire, STREAKS_ADDED);
    const { number } = taskIdentity(stretch);
    await checkOffAt(owner, grimoire, taskIdentity(stretch), {
      at: new Date(NOW.getTime() - MS_PER_DAY),
      timeZone: "UTC",
    });
    const today = localDate(NOW, "UTC");
    const yesterday = addDays(today, -1);
    const earlier = addDays(today, -2);
    const experience = await readExperience(owner.id);

    await expect(
      mark(morning, { date: earlier, done: true }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      mark(morning, { date: earlier, done: true }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(checkOffDates(owner, grimoire, number)).resolves.toStrictEqual(
      [earlier, yesterday],
    );
    await expect(readExperience(owner.id)).resolves.not.toStrictEqual(
      experience,
    );

    await expect(
      mark(morning, { date: yesterday, done: false }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(checkOffDates(owner, grimoire, number)).resolves.toStrictEqual(
      [earlier],
    );
  });

  test("a square shown as today remains on its selected date across the owner's midnight", async () => {
    const morning = await morningTasks();
    const { owner, grimoire } = morning;
    await saveTimeZone(owner.id, TOKYO);
    const before = new Date(TOKYO_MIDNIGHT.getTime() - 1);
    const rendered = await historyOf(owner, grimoire, before);
    requireTestCondition(rendered !== undefined, "Missing streak task");

    await expect(
      mark(morning, { date: rendered.today, done: true }, TOKYO_MIDNIGHT),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(
      streakAt(owner, grimoire, TOKYO_MIDNIGHT),
    ).resolves.toMatchObject({
      today: addDays(rendered.today, 1),
      dates: [rendered.today],
      done: false,
    });
  });

  test("marking the current square checks off the task through the ordinary write, with its Undo", async () => {
    const { owner, grimoire, stretch, passageId } = await morningTasks();
    const { number } = taskIdentity(stretch);
    await signIn(owner);
    const now = new Date();
    const today = localDate(now, "UTC");
    const square = { grimoireId: grimoire.id, date: today, number, done: true };

    const marked = await markTaskPeriodAction(square);
    requireTestCondition(
      marked.kind === "saved" && marked.historyRequest !== undefined,
      "Missing check-off Undo",
    );

    expect(marked.historyRequest).toMatchObject({
      grimoireId: grimoire.id,
      passageId,
      change: { kind: "undo" },
    });
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toContainEqual(
      expect.objectContaining({ id: stretch.id, checkedOff: true }),
    );
    await expect(
      checkOffDates(owner, grimoire, number, now),
    ).resolves.toStrictEqual([today]);

    await expect(markTaskPeriodAction(square)).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(
      checkOffDates(owner, grimoire, number, now),
    ).resolves.toStrictEqual([today]);

    await expect(
      changeTaskAction(marked.historyRequest),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(
      checkOffDates(owner, grimoire, number, now),
    ).resolves.toBeUndefined();
    await expect(
      markTaskPeriodAction({ ...square, done: false }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      markTaskPeriodAction({ ...square, number: HUGE_NUMBER }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.changeProblems.invalid"),
    });
  });

  test("marking the current square saves the check-off on that date", async () => {
    const morning = await morningTasks();
    const { owner, grimoire } = morning;
    await addedAt(grimoire, STREAKS_ADDED);
    const today = localDate(NOW, "UTC");

    await expect(
      mark(morning, { date: today, done: true }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(streakAt(owner, grimoire, NOW)).resolves.toStrictEqual({
      today,
      dates: [today],
      done: true,
    });
  });

  test("a date before the task was added can be marked", async () => {
    const morning = await morningTasks();
    const { owner, grimoire, stretch } = morning;
    await addedAt(grimoire, NOW);
    const earlier = addDays(localDate(NOW, "UTC"), -2);

    await expect(
      mark(morning, { date: earlier, done: true }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      checkOffDates(owner, grimoire, taskIdentity(stretch).number),
    ).resolves.toStrictEqual([earlier]);
  });

  test("a mark is refused for a future date, a date out of the table, a one-off task, a deleted grimoire or a stranger", async () => {
    const morning = await morningTasks();
    const { owner, grimoire, stretch, water } = morning;
    const stranger = await testUser();
    await addedAt(grimoire, STREAKS_ADDED);
    await checkOffAt(owner, grimoire, taskIdentity(stretch), {
      at: NOW,
      timeZone: "UTC",
    });
    const today = localDate(NOW, "UTC");
    const yesterday = { date: addDays(today, -1), done: true };

    await expect(
      Promise.all([
        mark(morning, { date: addDays(today, 1), done: true }),
        mark(morning, {
          date: addDays(today, -STREAK_TABLE_PERIODS),
          done: true,
        }),
        mark(morning, { ...yesterday, number: taskIdentity(water).number }),
        mark({ ...morning, owner: stranger }, yesterday),
      ]),
    ).resolves.toStrictEqual([
      { kind: "out-of-range" },
      { kind: "out-of-range" },
      { kind: "missing" },
      { kind: "missing" },
    ]);

    await changeGrimoireStatus(owner.id, grimoire.id, "deleted");

    await expect(mark(morning, yesterday)).resolves.toStrictEqual({
      kind: "missing",
    });

    await changeGrimoireStatus(owner.id, grimoire.id, "active");

    await expect(
      checkOffDates(owner, grimoire, taskIdentity(stretch).number),
    ).resolves.toStrictEqual([today]);
  });
});

describe("marking weeks in Home's streaks", () => {
  test("marking an earlier week adds a check-off in it, and unchecking takes back the week's", async () => {
    const morning = await morningTasks("weekly");
    const { owner, grimoire, stretch } = morning;
    await addedAt(grimoire, STREAKS_ADDED);
    const now = new Date(NOW.getTime() + 2 * MS_PER_DAY);
    const { number } = taskIdentity(stretch);
    await checkOffAt(owner, grimoire, taskIdentity(stretch), {
      at: now,
      timeZone: "UTC",
    });
    const today = localDate(now, "UTC");
    const lastWeek = addPeriods(today, "weekly", -1);

    await expect(
      mark(morning, { date: addDays(lastWeek, THURSDAY), done: true }, now),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      checkOffDates(owner, grimoire, number, now),
    ).resolves.toStrictEqual([lastWeek, periodOf(today, "weekly")]);

    await expect(
      Promise.all([
        mark(
          morning,
          { date: addPeriods(today, "weekly", 1), done: false },
          now,
        ),
        mark(
          morning,
          {
            date: addPeriods(today, "weekly", -STREAK_TABLE_PERIODS),
            done: true,
          },
          now,
        ),
      ]),
    ).resolves.toStrictEqual([
      { kind: "out-of-range" },
      { kind: "out-of-range" },
    ]);

    await expect(
      mark(morning, { date: addDays(lastWeek, SUNDAY), done: false }, now),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      checkOffDates(owner, grimoire, number, now),
    ).resolves.toStrictEqual([periodOf(today, "weekly")]);
  });
});
