import { describe, expect, test } from "vitest";
import { readTaskYears } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import {
  addedAt,
  fromHome,
  type Morning,
  morning,
  NOW,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import type { TaskYear } from "@/domain/features/streaks/consistency.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";

const LONG_AGO = new Date("2024-01-01T12:00:00Z");

async function repeatingSince(
  since: Date,
  cadence?: Cadence,
): Promise<Morning> {
  const found = await morning(cadence);
  await addedAt(found.grimoire, since);
  return found;
}

async function checkOffOn(
  { owner, grimoire, stretch }: Morning,
  days: readonly string[],
): Promise<void> {
  await checkOffAt(
    owner,
    grimoire,
    taskIdentity(stretch),
    ...days.map((day) => ({
      at: new Date(`${day}T12:00:00Z`),
      timeZone: "UTC",
    })),
  );
}

async function yearOf({
  owner,
}: Morning): Promise<
  Pick<TaskYear, "oldest" | "recent" | "weekdays"> | undefined
> {
  const [year] = await readTaskYears(owner.id, NOW);
  return (
    year && {
      weekdays: year.weekdays,
      recent: year.recent,
      oldest: year.oldest,
    }
  );
}

describe("a recurring task's year", () => {
  test("counts each weekday over 52 weeks, and sends only the latest days", async () => {
    const found = await repeatingSince(LONG_AGO);
    await checkOffOn(found, [
      "2025-03-11",
      "2025-03-12",
      "2026-01-30",
      "2026-03-02",
      "2026-03-09",
      "2026-03-10",
    ]);

    await expect(yearOf(found)).resolves.toStrictEqual({
      weekdays: [2, 1, 1, 0, 1, 0, 0],
      recent: [0, 1, 8],
      oldest: 363,
    });
  });

  test("reaches a day further back while today isn't done", async () => {
    const found = await repeatingSince(LONG_AGO);
    await checkOffOn(found, ["2025-03-10", "2025-03-11"]);

    await expect(yearOf(found)).resolves.toStrictEqual({
      weekdays: [0, 1, 0, 0, 0, 0, 0],
      recent: [],
      oldest: 364,
    });
  });

  test.for([
    { cadence: "weekly", date: "2026-03-02", weekdays: [0, 1, 0, 0, 0, 0, 0] },
    { cadence: "monthly", date: "2026-02-01", weekdays: [0, 1, 0, 0, 0, 0, 0] },
    { cadence: "daily", date: "2026-03-09", weekdays: [1, 0, 0, 0, 0, 0, 0] },
  ] as const)(
    "a late $cadence mark is for its own period",
    async ({ cadence, date, weekdays }) => {
      const found = await repeatingSince(LONG_AGO, cadence);
      await fromHome(found.owner, found, true, { now: NOW, date });

      await expect(yearOf(found)).resolves.toStrictEqual({
        weekdays,
        recent: [1],
        oldest: 1,
      });
    },
  );

  test("two check-offs in one week count once, on the first day", async () => {
    const found = await repeatingSince(LONG_AGO, "weekly");
    await checkOffOn(found, ["2026-03-04", "2026-03-06"]);

    await expect(yearOf(found)).resolves.toStrictEqual({
      weekdays: [0, 0, 1, 0, 0, 0, 0],
      recent: [1],
      oldest: 1,
    });
  });

  test("starts at most a table before the task repeated", async () => {
    const found = await repeatingSince(new Date("2026-03-08T12:00:00Z"));
    await checkOffOn(found, ["2026-02-10", "2026-03-04", "2026-03-10"]);

    await expect(yearOf(found)).resolves.toStrictEqual({
      weekdays: [0, 1, 1, 0, 0, 0, 0],
      recent: [0, 6],
      oldest: 6,
    });
  });
});
