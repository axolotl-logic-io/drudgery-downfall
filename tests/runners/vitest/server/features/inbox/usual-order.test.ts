import { describe, expect, test } from "vitest";
import { readInbox } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";
import { MS_PER_DAY, MS_PER_MINUTE } from "@/shared/constants/time.ts";
import { localDate } from "@/shared/local-date.ts";

const TODAY = new Date("2026-06-15T09:00:00Z");
const DAILY = { timeZone: "UTC", cadence: "daily" } as const;

interface House {
  readonly user: User;
  readonly grimoire: Grimoire;
  readonly brush: Task;
  readonly floss: Task;
  readonly walk: Task;
}

async function house(): Promise<House> {
  const user = await testUser();
  const data = testData(user);
  const grimoire = await data.grimoire();
  const brush = await data.task(grimoire, "Brush", "daily");
  const floss = await data.task(grimoire, "Floss", "daily");
  const walk = await data.task(grimoire, "Walk", "daily");
  await data.task(grimoire, "Renew passport");
  return { user, grimoire, brush, floss, walk };
}

/** Checks the tasks off a minute apart, on the day that is so many days ago. */
async function checkOffInOrder(
  { user, grimoire }: Pick<House, "user" | "grimoire">,
  daysAgo: number,
  tasks: readonly Task[],
): Promise<void> {
  const start = TODAY.getTime() - daysAgo * MS_PER_DAY;
  await Promise.all(
    tasks.map((task, index) =>
      checkOffAt(user, grimoire, taskIdentity(task), {
        ...DAILY,
        at: new Date(start + index * MS_PER_MINUTE),
      }),
    ),
  );
}

async function repeat(
  home: House,
  days: readonly number[],
  tasks: readonly Task[],
): Promise<void> {
  await Promise.all(days.map((day) => checkOffInOrder(home, day, tasks)));
}

async function inbox({ id }: User): Promise<readonly string[]> {
  const tasks = await readInbox(id, new Date(TODAY.getTime() + MS_PER_DAY));
  return tasks.map(({ text }) => text);
}

const NOT_LEARNED = ["Brush", "Floss", "Walk", "Renew passport"] as const;
const LEARNED = ["Walk", "Floss", "Brush", "Renew passport"] as const;

describe("the Inbox's usual order", () => {
  test("starts once tasks have been checked off together on three days", async () => {
    const home = await house();
    const { user, brush, floss, walk } = home;
    await repeat(home, [1, 2], [walk, floss, brush]);

    await expect(inbox(user)).resolves.toStrictEqual(NOT_LEARNED);

    await repeat(home, [3], [walk, floss, brush]);

    await expect(inbox(user)).resolves.toStrictEqual(LEARNED);
  });

  test("doesn't count a day when only one task was checked off", async () => {
    const home = await house();
    const { user, brush, floss, walk } = home;
    await repeat(home, [1, 2], [walk, floss, brush]);
    await repeat(home, [3, 4, 5], [walk]);

    await expect(inbox(user)).resolves.toStrictEqual(NOT_LEARNED);
  });

  test("keeps a task's place when others are skipped on some days", async () => {
    const home = await house();
    const { user, brush, floss, walk } = home;
    await repeat(home, [1, 2, 3], [walk, floss, brush]);
    await repeat(home, [4, 5, 6, 7, 8, 9], [floss, brush]);

    await expect(inbox(user)).resolves.toStrictEqual(LEARNED);
  });

  test("gives recent days more weight than old ones", async () => {
    const home = await house();
    const { user, brush, floss, walk } = home;
    await repeat(home, [26, 27, 28, 29, 30], [brush, floss, walk]);
    await repeat(home, [1, 2, 3], [walk, floss, brush]);

    await expect(inbox(user)).resolves.toStrictEqual(LEARNED);
  });

  test("forgets what is more than a month old", async () => {
    const home = await house();
    const { user, brush, floss, walk } = home;
    await repeat(home, [31, 32, 33], [walk, floss, brush]);

    await expect(inbox(user)).resolves.toStrictEqual(NOT_LEARNED);

    await repeat(home, [28, 29, 30], [walk, floss, brush]);

    await expect(inbox(user)).resolves.toStrictEqual(LEARNED);
  });

  test("changes only the next day", async () => {
    const home = await house();
    const { user, brush, floss, walk } = home;
    await repeat(home, [1, 2], [walk, floss, brush]);
    await repeat(home, [-1], [walk, floss, brush]);
    const later = new Date(TODAY.getTime() + 2 * MS_PER_DAY);

    await expect(inbox(user)).resolves.toStrictEqual(["Renew passport"]);

    const next = await readInbox(user.id, later);

    expect(next.map(({ text }) => text)).toStrictEqual(LEARNED);
  });

  test("ignores past days that were filled in later", async () => {
    const home = await house();
    const { user, grimoire, brush, floss, walk } = home;
    const now = new Date();
    for (const daysAgo of [1, 2, 3]) {
      const date = localDate(
        new Date(now.getTime() - daysAgo * MS_PER_DAY),
        "UTC",
      );
      for (const task of [walk, floss, brush]) {
        const { number } = taskIdentity(task);
        // Each is filled in after the one before it.
        // biome-ignore lint/performance/noAwaitInLoops: the order matters
        const { kind } = await markTaskPeriod(user.id, grimoire.id, {
          number,
          date,
          done: true,
        });

        expect(kind).toBe("saved");
      }
    }
    const { usualPlaces } = await readHome(user.id);

    expect(usualPlaces).toStrictEqual([]);
  });

  test("is each person's own in a shared grimoire", async () => {
    const home = await house();
    const { user, grimoire, brush, floss, walk } = home;
    const member = await testUser();
    await addMember(user, grimoire.id, member);
    await repeat(home, [1, 2, 3], [walk, floss, brush]);

    await expect(inbox(user)).resolves.toStrictEqual(LEARNED);
    await expect(inbox(member)).resolves.toStrictEqual(NOT_LEARNED);
  });

  test("mixes the tasks of different grimoires and cadences", async () => {
    const home = await house();
    const { user, grimoire, brush } = home;
    const work = await testData(user).grimoire("Work");
    const report = await testData(user).task(work, "Report", "weekly");
    for (const daysAgo of [7, 14, 21]) {
      const at = new Date(TODAY.getTime() - daysAgo * MS_PER_DAY);
      // biome-ignore lint/performance/noAwaitInLoops: the last one sets the task
      await checkOffAt(user, work, taskIdentity(report), {
        timeZone: "UTC",
        cadence: "weekly",
        at,
      });
      await checkOffAt(user, grimoire, taskIdentity(brush), {
        ...DAILY,
        at: new Date(at.getTime() + MS_PER_MINUTE),
      });
    }

    await expect(inbox(user)).resolves.toStrictEqual([
      "Report",
      "Brush",
      "Floss",
      "Walk",
      "Renew passport",
    ]);
  });
});
