// Passage schedules against the database: a passage keeps its schedules'
// hours, weekdays and colors through every change; everyone the passage is
// open to may change them; and the header and Home read the schedules of the
// passages in the user's Active grimoires.

import { describe, expect, test, vi } from "vitest";
import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
  WEEKDAYS,
} from "@/constants/features/schedules/schedules.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { ScheduleRequest } from "@/domain/features/schedules/passage-schedule.ts";
import { saveTimeZone } from "@/server/db/features/accounts/users-writes.ts";
import { changeGrimoireStatus } from "@/server/db/features/grimoires/grimoire-writes.ts";
import { readHome } from "@/server/db/features/home/home-reads.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { readPassageSchedules } from "@/server/db/features/schedules/passage-schedule-reads.ts";
import {
  readScheduledPassages,
  readScheduleHeader,
} from "@/server/db/features/schedules/schedule-reads.ts";
import {
  removePassageSchedule,
  savePassageSchedule,
} from "@/server/db/features/schedules/schedule-writes.ts";
import { todayPassages } from "@/shared/rules/schedules/today-passages.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  doesWriteExpireRead,
  lifetimesOf,
} from "../test-database/read-cache-test-kit.ts";

const MORNING = { startMinute: 480, endMinute: 720 } as const;
const WORK = { startMinute: 720, endMinute: 1200 } as const;
const EVENING = { startMinute: 1200, endMinute: LAST_CLOCK_MINUTE } as const;
const ALL_DAY = { startMinute: 0, endMinute: LAST_CLOCK_MINUTE } as const;
const UTC = "UTC";
const SECOND_MS = 1000;
const HOUR_MS = 3_600_000;
// A guid no schedule has.
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

interface Setup {
  readonly owner: User;
  readonly quest: Grimoire;
  readonly passage: Passage;
}

function saved(list: Awaited<ReturnType<typeof savePassage>>): Passage {
  if (typeof list !== "object" || !("id" in list)) {
    throw new Error("The passage was not saved");
  }
  return list;
}

function plan(overrides: Partial<ScheduleRequest> = {}): ScheduleRequest {
  return { days: [...EVERY_DAY], ...MORNING, color: 0, ...overrides };
}

// An owner's grimoire with a task passage, named name.
async function setup(
  owner?: User,
  quest = "Household",
  name = "Chores",
): Promise<Setup> {
  const user = owner ?? (await testUser());
  const grimoire = await testData(user).quest(quest);
  const passage = saved(
    await savePassage(user.id, grimoire.id, { name, type: "task" }),
  );
  return { owner: user, quest: grimoire, passage };
}

function address({ quest, passage }: Setup): {
  readonly questId: Grimoire["id"];
  readonly listId: Passage["id"];
} {
  return { questId: quest.id, listId: passage.id };
}

// Today's weekday in UTC, as Home reads it.
function weekdayToday(): number {
  return new Date().getUTCDay();
}

describe("a passage's schedules", () => {
  test("use_case_schedule_passage: a passage keeps its schedules in start order, and they change and go", async () => {
    const chores = await setup();
    const { owner } = chores;
    const at = address(chores);

    await expect(readPassageSchedules(owner.id, at)).resolves.toStrictEqual([]);

    await savePassageSchedule(owner.id, at, plan(EVENING));
    const added = await savePassageSchedule(
      owner.id,
      at,
      plan({ ...WORK, days: [...WEEKDAYS], color: 1 }),
    );
    requireTestCondition(added !== undefined, "The schedule was not added");

    expect(added.map(({ id: _id, ...schedule }) => schedule)).toStrictEqual([
      plan({ ...WORK, days: [...WEEKDAYS], color: 1 }),
      plan(EVENING),
    ]);

    const [work, evening] = added;
    requireTestCondition(
      work !== undefined && evening !== undefined,
      "Both schedules were added",
    );

    await expect(
      savePassageSchedule(
        owner.id,
        at,
        plan({ ...MORNING, color: 2 }),
        work.id,
      ),
    ).resolves.toStrictEqual([
      { id: work.id, ...plan({ ...MORNING, color: 2 }) },
      evening,
    ]);
    await expect(
      removePassageSchedule(owner.id, at, evening.id),
    ).resolves.toStrictEqual([
      { id: work.id, ...plan({ ...MORNING, color: 2 }) },
    ]);
  });

  test("a schedule changes only in a passage open to the user", async () => {
    const chores = await setup();
    const { owner } = chores;
    const at = address(chores);
    const [schedule] = (await savePassageSchedule(owner.id, at, plan())) ?? [];
    requireTestCondition(schedule !== undefined, "The schedule was added");
    const stranger = await testUser();
    const member = await testUser();
    await addMember(owner, chores.quest.id, member);
    const other = await setup(owner, "Away");

    await expect(
      readPassageSchedules(stranger.id, at),
    ).resolves.toBeUndefined();
    await expect(
      savePassageSchedule(stranger.id, at, plan()),
    ).resolves.toBeUndefined();
    await expect(
      removePassageSchedule(stranger.id, at, schedule.id),
    ).resolves.toBeUndefined();
    // A schedule of one passage can't be changed through another.
    await expect(
      removePassageSchedule(owner.id, address(other), schedule.id),
    ).resolves.toBeUndefined();
    await expect(
      removePassageSchedule(owner.id, at, UNKNOWN_ID),
    ).resolves.toBeUndefined();

    await expect(
      savePassageSchedule(member.id, at, plan(EVENING), schedule.id),
    ).resolves.toStrictEqual([{ id: schedule.id, ...plan(EVENING) }]);
  });

  test("use_case_schedule_header_color: the header takes the name and color of the passage scheduled now that comes first, in an Active grimoire", async ({
    onTestFinished,
  }) => {
    const now = new Date("2026-12-21T12:00:00Z");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const household = await setup();
    const { owner } = household;
    const away = await setup(owner, "Away", "Holiday");
    await savePassageSchedule(
      owner.id,
      address(household),
      plan({
        ...ALL_DAY,
        days: [...EVERY_DAY].filter((day) => day !== now.getUTCDay()),
      }),
    );
    await savePassageSchedule(owner.id, address(away), plan(ALL_DAY));
    await savePassageSchedule(
      owner.id,
      address(household),
      plan({ ...ALL_DAY, color: 1 }),
    );

    // Schedules with the same hours keep the order of their grimoires.
    await expect(readScheduleHeader(owner.id, UTC)).resolves.toStrictEqual({
      name: "Chores",
      color: 1,
    });

    await changeGrimoireStatus(owner.id, household.quest.id, "deleted");

    await expect(readScheduleHeader(owner.id, UTC)).resolves.toStrictEqual({
      name: "Holiday",
      color: 0,
    });
  });

  test("use_case_check_off_scheduled_tasks: Home lists one card per passage scheduled today, with all its hours today and its tasks once", async () => {
    const chores = await setup();
    const { owner, quest } = chores;
    const dishes = "Wash the dishes";
    await writePassageContents(owner.id, quest.id, chores.passage.id, {
      kind: "add",
      text: dishes,
    });
    const notes = saved(
      await savePassage(owner.id, quest.id, { name: "Notes", type: "tally" }),
    );
    const tomorrow = (weekdayToday() + 1) % EVERY_DAY.length;
    // The later stretch is saved first, so the card's color comes from the
    // earliest start, not the first schedule saved.
    await savePassageSchedule(
      owner.id,
      address(chores),
      plan({ ...WORK, color: 2 }),
    );
    await savePassageSchedule(owner.id, address(chores), plan({ color: 1 }));
    await savePassageSchedule(
      owner.id,
      { questId: quest.id, listId: notes.id },
      plan(EVENING),
    );
    await savePassageSchedule(
      owner.id,
      address(chores),
      plan({ days: [tomorrow] }),
    );

    const passages = todayPassages(
      await readScheduledPassages(owner.id),
      await readHome(owner.id, UTC),
    );

    expect(
      passages.map(({ name, color, hours, tasks }) => ({
        name,
        color,
        hours: hours.map(({ startMinute, endMinute }) => ({
          startMinute,
          endMinute,
        })),
        tasks: tasks.map(({ text }) => text),
      })),
    ).toStrictEqual([
      { name: "Chores", color: 1, hours: [MORNING, WORK], tasks: [dishes] },
      { name: "Notes", color: 0, hours: [EVENING], tasks: [] },
    ]);
  });

  test.each([
    { surface: "header", read: readScheduleHeader },
    { surface: "Home", read: readHome },
  ])(
    "a new schedule expires a grimoire member's $surface read",
    async ({ read }) => {
      expect.assertions(2);

      const chores = await setup();
      const { owner, quest } = chores;
      const member = await testUser();
      await addMember(owner, quest.id, member);

      await expect(
        doesWriteExpireRead(
          () => read(member.id, UTC),
          async () => {
            await expect(
              savePassageSchedule(owner.id, address(chores), plan(ALL_DAY)),
            ).resolves.toHaveLength(1);
          },
        ),
      ).resolves.toBe(true);
    },
  );

  test.for([
    ["UTC", "Asia/Tokyo", "2026-12-21T15:00:00Z"],
    ["Asia/Tokyo", "UTC", "2026-12-21T15:00:00Z"],
    // Santiago's clocks go forward at midnight, so its day ends at 01:00.
    ["America/Los_Angeles", "America/Santiago", "2027-09-05T04:00:00Z"],
  ] as const)(
    "scheduled tasks on Home for a member in %s and an owner in %s are kept until the first of their days ends, at %s",
    async ([timeZone, ownerTimeZone, end]) => {
      const hours = 3;
      const now = new Date(Date.parse(end) - hours * HOUR_MS);
      const chores = await setup();
      const { owner, quest } = chores;
      const member = await testUser();
      await addMember(owner, quest.id, member);
      await saveTimeZone(owner.id, ownerTimeZone);
      await savePassageSchedule(owner.id, address(chores), plan(ALL_DAY));

      const lifetimes = await lifetimesOf(() =>
        readHome(member.id, timeZone, now),
      );

      const ends = lifetimes.flatMap((lifetime) => {
        if (typeof lifetime === "string") {
          return [];
        }
        return lifetime.expire ?? [];
      });

      expect(ends).toStrictEqual([(hours * HOUR_MS) / SECOND_MS]);
    },
  );
});
