// "use_case_schedule_activity" and "use_case_activity_header_color" in
// use-cases/activities.md, and "use_case_check_off_activity_tasks" in
// use-cases/home.md, against the database: a Schedule passage's activities
// keep their hours, weekdays, color and linked task passages through every change
// they take; and the header and Home read the activities in the Schedule
// passages of the user's Active grimoires.

import { eq } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { spells } from "@/server/infrastructure/db/tables/passages.ts";
import {
  readActivityHeader,
  readTodayActivities,
} from "@/server/reads/activities/activity-reads.ts";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { readSpellsNow } from "@/server/reads/passages/spell-reads.ts";
import { changeGrimoireStatus } from "@/server/writes/grimoires/store.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import { writePassageContents } from "@/server/writes/passages/spell-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
  SATURDAY,
  WEEKDAYS,
} from "@/shared/domain/activities/activity-hours.ts";
import type { ActivityRequest } from "@/shared/domain/activities/activity-plan.ts";
import type { SpellChange } from "@/shared/domain/passages/spell.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

import { writeExpiresRead } from "../test-database/read-cache-test-kit.ts";

const MORNING = { startMinute: 480, endMinute: 720 } as const;
const WORK = { startMinute: 720, endMinute: 1200 } as const;
const EVENING = { startMinute: 1200, endMinute: LAST_CLOCK_MINUTE } as const;
const ALL_DAY = { startMinute: 0, endMinute: LAST_CLOCK_MINUTE } as const;
const UTC = "UTC";
// A guid no task passage has.
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

interface Week {
  readonly owner: User;
  readonly quest: Grimoire;
  readonly schedule: Passage;
  // Runs a change on Week as the owner.
  readonly change: (
    change: SpellChange,
  ) => ReturnType<typeof writePassageContents>;
}

function saved(list: Awaited<ReturnType<typeof savePassage>>): Passage {
  if (typeof list !== "object" || !("id" in list)) {
    throw new Error("The passage was not saved");
  }
  return list;
}

function plan(overrides: Partial<ActivityRequest> = {}): ActivityRequest {
  return {
    days: [...EVERY_DAY],
    ...MORNING,
    passageIds: [],
    ...overrides,
  };
}

// An owner's grimoire with a Schedule passage "Week".
async function week(owner?: User, name = "Household"): Promise<Week> {
  const user = owner ?? (await testUser());
  const quest = await testData(user).quest(name);
  const schedule = saved(
    await savePassage(user.id, quest.id, { name: "Week", type: "schedule" }),
  );
  return {
    owner: user,
    quest,
    schedule,
    change: (change: SpellChange) =>
      writePassageContents(user.id, quest.id, schedule.id, change),
  };
}

async function activitiesOf({ owner, quest, schedule }: Week): Promise<
  readonly {
    readonly name: string;
    readonly activity: unknown;
  }[]
> {
  const items = await readSpellsNow(owner.id, quest.id, schedule.id);
  return items.map(({ text, activity }) => ({ name: text, activity }));
}

// Today's weekday in UTC, as Home reads it.
function weekdayToday(): number {
  return new Date().getUTCDay();
}

describe("Schedule passages", () => {
  test("use_case_schedule_activity: an activity keeps its hours, weekdays and links, and takes the next header color", async () => {
    const setup = await week();
    const { owner, quest, change } = setup;
    const [tasks] = await readPassages(owner.id, quest.id);
    requireTestCondition(tasks !== undefined, "The grimoire has no Tasks");

    expect(
      (
        await change({
          kind: "add",
          text: "Morning chores",
          activity: plan({ passageIds: [tasks.id] }),
        })
      ).result,
    ).toBe("saved");

    await change({
      kind: "add",
      text: "Work",
      activity: plan({
        ...WORK,
        days: [...WEEKDAYS],
        passageIds: [tasks.id],
      }),
    });
    await change({ kind: "add", text: "Relaxation", activity: plan(EVENING) });

    await expect(activitiesOf(setup)).resolves.toStrictEqual([
      {
        name: "Morning chores",
        activity: { ...plan({ passageIds: [tasks.id] }), color: 0 },
      },
      {
        name: "Work",
        activity: {
          ...plan({ ...WORK, days: [...WEEKDAYS], passageIds: [tasks.id] }),
          color: 1,
        },
      },
      { name: "Relaxation", activity: { ...plan(EVENING), color: 2 } },
    ]);
  });

  test("use_case_schedule_activity: Edit activity saves the name and plan together and keeps the color, and Undo puts them back", async () => {
    const setup = await week();
    const { change } = setup;
    await change({ kind: "add", text: "Chores", activity: plan() });
    await change({ kind: "add", text: "Reading", activity: plan(EVENING) });
    const [chores] = await readSpellsNow(
      setup.owner.id,
      setup.quest.id,
      setup.schedule.id,
    );
    requireTestCondition(chores !== undefined, "The activity was not added");

    const edited = await change({
      kind: "activity",
      id: chores.id,
      text: "Morning chores",
      activity: plan({ ...WORK, days: [SATURDAY] }),
    });
    requireTestCondition(edited.result === "saved", "Missing change version");

    await expect(activitiesOf(setup)).resolves.toStrictEqual([
      {
        name: "Morning chores",
        activity: { ...plan({ ...WORK, days: [SATURDAY] }), color: 0 },
      },
      { name: "Reading", activity: { ...plan(EVENING), color: 1 } },
    ]);
    // The same name and plan change nothing.
    expect(
      (
        await change({
          kind: "activity",
          id: chores.id,
          text: "Morning chores",
          activity: plan({ ...WORK, days: [SATURDAY] }),
        })
      ).result,
    ).toBe("unchanged");

    expect(
      (await change({ kind: "undo", version: edited.version })).result,
    ).toBe("saved");
    await expect(activitiesOf(setup)).resolves.toStrictEqual([
      { name: "Chores", activity: { ...plan(), color: 0 } },
      { name: "Reading", activity: { ...plan(EVENING), color: 1 } },
    ]);
  });

  test("use_case_schedule_activity: an activity needs its plan, its links must be open to the user, and it stays in its passage", async () => {
    const setup = await week();
    const { owner, quest, schedule, change } = setup;
    const stranger = await week(undefined, "Elsewhere");
    const [theirs] = await readPassages(stranger.owner.id, stranger.quest.id);
    requireTestCondition(
      theirs !== undefined,
      "The other grimoire has no Tasks passage",
    );

    // An activity without hours isn't saved.
    expect((await change({ kind: "add", text: "Chores" })).result).toBe(
      "unchanged",
    );
    // Linked work the user can't see isn't saved.
    expect(
      (
        await change({
          kind: "add",
          text: "Chores",
          activity: plan({ passageIds: [theirs.id] }),
        })
      ).result,
    ).toBe("missing");
    expect(
      (
        await change({
          kind: "add",
          text: "Chores",
          activity: plan({ passageIds: [UNKNOWN_ID] }),
        })
      ).result,
    ).toBe("missing");

    // Only a Schedule passage takes hours.
    const [tasks] = await readPassages(owner.id, quest.id);
    requireTestCondition(tasks !== undefined, "The grimoire has no Tasks");

    expect(
      (
        await writePassageContents(owner.id, quest.id, tasks.id, {
          kind: "add",
          text: "Chores",
          activity: plan(),
        })
      ).result,
    ).toBe("unchanged");

    await change({ kind: "add", text: "Chores", activity: plan() });
    const [chores] = await readSpellsNow(owner.id, quest.id, schedule.id);
    requireTestCondition(chores !== undefined, "The activity was not added");

    // An activity can't be split or moved into another passage.
    expect(
      (
        await change({
          kind: "split",
          id: chores.id,
          texts: ["Dishes", "Laundry"],
        })
      ).result,
    ).toBe("unchanged");
    expect(
      (await change({ kind: "move", id: chores.id, destination: tasks.id }))
        .result,
    ).toBe("unchanged");

    // A Schedule passage keeps its kind, and other passages can't become one.
    await savePassage(
      owner.id,
      quest.id,
      { name: "Week", type: "plain" },
      { listId: schedule.id },
    );
    await savePassage(
      owner.id,
      quest.id,
      { name: tasks.name, type: "schedule" },
      { listId: tasks.id },
    );
    const kinds = (await readPassages(owner.id, quest.id)).map(
      ({ id, type }) => ({ id, type }),
    );

    expect(kinds).toContainEqual({ id: schedule.id, type: "schedule" });
    expect(kinds).toContainEqual({ id: tasks.id, type: "task" });
  });

  test("editing a shared activity keeps links to task passages outside the editor's grimoires", async () => {
    const { owner, quest, schedule, change } = await week();
    const privateGrimoire = await testData(owner).quest("Private work");
    const privateTask = await testData(owner).task(
      privateGrimoire,
      "Pay a bill",
    );
    const [privatePassage] = await readPassages(owner.id, privateGrimoire.id);
    requireTestCondition(
      privatePassage !== undefined,
      "The private grimoire has no Tasks passage",
    );
    const member = await testUser();
    await addMember(owner, quest.id, member);
    await change({
      kind: "add",
      text: "Chores",
      activity: plan({ passageIds: [privatePassage.id] }),
    });
    const [chores] = await readSpellsNow(member.id, quest.id, schedule.id);
    requireTestCondition(chores !== undefined, "The activity is shared");

    await expect(
      writePassageContents(member.id, quest.id, schedule.id, {
        kind: "activity",
        id: chores.id,
        text: "Morning chores",
        activity: plan(),
      }),
    ).resolves.toMatchObject({ result: "saved" });

    const todayForOwner = await readTodayActivities(owner.id, UTC);
    const todayForMember = await readTodayActivities(member.id, UTC);

    expect(todayForOwner.activities).toMatchObject([
      { name: "Morning chores", tasks: [{ id: privateTask.id }] },
    ]);
    expect(todayForMember.activities).toMatchObject([
      { name: "Morning chores", tasks: [] },
    ]);
  });

  test.each([
    { surface: "header", read: readActivityHeader },
    { surface: "Home", read: readTodayActivities },
  ])(
    "a new activity expires a grimoire member's $surface read",
    async ({ read }) => {
      expect.assertions(2);

      const { owner, quest, change } = await week();
      const member = await testUser();
      await addMember(owner, quest.id, member);

      await expect(
        writeExpiresRead(
          () => read(member.id, UTC),
          async () => {
            await expect(
              change({
                kind: "add",
                text: "Open studio",
                activity: plan(ALL_DAY),
              }),
            ).resolves.toMatchObject({ result: "saved" });
          },
        ),
      ).resolves.toBe(true);
    },
  );

  test("use_case_activity_header_color: the header takes the color of the activity taking place now that comes first, in an Active grimoire", async ({
    onTestFinished,
  }) => {
    const now = new Date("2026-12-21T12:00:00Z");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const household = await week();
    const { owner } = household;
    const away = await week(owner, "Away");
    await household.change({
      kind: "add",
      text: "Not today",
      activity: plan({
        ...ALL_DAY,
        days: [...EVERY_DAY].filter((day) => day !== now.getUTCDay()),
      }),
    });
    await away.change({
      kind: "add",
      text: "Holiday",
      activity: plan(ALL_DAY),
    });
    await household.change({
      kind: "add",
      text: "Also all day",
      activity: plan(ALL_DAY),
    });

    // Activities with the same hours keep the order of their grimoires.
    await expect(readActivityHeader(owner.id, UTC)).resolves.toStrictEqual({
      name: "Also all day",
      color: 1,
    });

    await changeGrimoireStatus(owner.id, household.quest.id, "deleted");

    await expect(readActivityHeader(owner.id, UTC)).resolves.toStrictEqual({
      name: "Holiday",
      color: 0,
    });
  });

  test("use_case_check_off_activity_tasks: Home shows each linked passage's tasks under its earliest activity", async () => {
    const setup = await week();
    const { owner, quest, change } = setup;
    const report = await testData(owner).task(quest, "Write the report");
    const [tasks] = await readPassages(owner.id, quest.id);
    requireTestCondition(tasks !== undefined, "The grimoire has no Tasks");
    const chores = saved(
      await savePassage(owner.id, quest.id, { name: "Chores", type: "task" }),
    );
    const dishes = "Wash the dishes";
    await writePassageContents(owner.id, quest.id, chores.id, {
      kind: "add",
      text: dishes,
    });
    const tomorrow = (weekdayToday() + 1) % EVERY_DAY.length;
    await change({
      kind: "add",
      text: "Work",
      activity: plan({ ...WORK, passageIds: [tasks.id, chores.id] }),
    });
    await change({
      kind: "add",
      text: "Morning chores",
      activity: plan({ passageIds: [chores.id] }),
    });
    await change({ kind: "add", text: "Relaxation", activity: plan(EVENING) });
    await change({
      kind: "add",
      text: "Tomorrow only",
      activity: plan({ days: [tomorrow] }),
    });

    const { activities } = await readTodayActivities(owner.id, UTC);

    expect(
      activities.map(({ name, startMinute, endMinute, tasks: linked }) => ({
        name,
        startMinute,
        endMinute,
        tasks: linked.map(({ text }) => text),
      })),
    ).toStrictEqual([
      { name: "Morning chores", ...MORNING, tasks: [dishes] },
      { name: "Work", ...WORK, tasks: [report.text] },
      { name: "Relaxation", ...EVENING, tasks: [] },
    ]);
  });

  test("an older activity keeps its schedule and whole passage links", async () => {
    const setup = await week();
    const { owner, quest, schedule, change } = setup;
    const privateTask = await testData(owner).task(quest, "Pay a bill");
    const chores = saved(
      await savePassage(owner.id, quest.id, { name: "Chores", type: "task" }),
    );
    const dishes = "Wash the dishes";
    await writePassageContents(owner.id, quest.id, chores.id, {
      kind: "add",
      text: dishes,
    });
    const activity = plan({ ...EVENING, passageIds: [chores.id] });
    await change({ kind: "add", text: "Chores", activity });
    const [stored] = await readSpellsNow(owner.id, quest.id, schedule.id);
    requireTestCondition(stored !== undefined, "The activity was not added");
    await getDb()
      .update(spells)
      .set({
        activity: {
          ...activity,
          color: 0,
          endMinute: LAST_CLOCK_MINUTE + 1,
          taskIds: [privateTask.id],
        },
      })
      .where(eq(spells.id, stored.id));

    await expect(activitiesOf(setup)).resolves.toStrictEqual([
      { name: "Chores", activity: { ...activity, color: 0 } },
    ]);
    const { activities } = await readTodayActivities(owner.id, UTC);
    expect(
      activities.flatMap(({ tasks }) => tasks.map(({ text }) => text)),
    ).toStrictEqual([dishes]);
  });
});
