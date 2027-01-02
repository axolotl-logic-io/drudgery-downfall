import { describe, expect, test, vi } from "vitest";
import { SIGNED_IN_USER as MEMBER } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import {
  NOW_START,
  sampleActivity,
  sampleFight,
} from "#tests/runners/vitest/shared/health-test-kit.ts";
import {
  sampleGoalId,
  sampleNodeId,
  samplePassageId,
  sampleTaskId,
  sampleUserId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { sampleTask } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { SKIRMISH_CODE } from "@/domain/features/skirmishes/skirmish.ts";
import type { GoalSection } from "@/server/features/goals/goal-page-reads.ts";
import { headerBreadcrumbs, publicBreadcrumbs } from "@/web/features/site/header-breadcrumbs.ts";

const MORNINGS_ID = sampleGoalId("006b3300-e390-4fc8-b13c-5ff46ebf9400");
const MORNINGS: Goal = {
  id: MORNINGS_ID,
  name: "Mornings",
  createdAt: new Date("2026-10-09T12:00:00Z"),
  status: "active",
  sharing: { kind: "private" },
};

const CHORES: Passage = {
  id: samplePassageId("4c1c0f2e-5f5a-4a49-9c51-3b0c8f6a2d10"),
  name: null,
  type: "task",
};

const RIVERS: Passage = { ...CHORES, name: "Rivers", type: "essay" };

const OVERVIEW: GoalSection = {
  kind: "contents",
  folio: [],
  habits: { goal: { id: MORNINGS_ID, name: "Mornings" }, today: "2026-12-18", habits: [] },
  moveGoals: [],
};
const WORD_GOAL = 2000;

const PARAGRAPH = {
  id: sampleNodeId(),
  kind: "paragraph",
  parentId: null,
  content: "The roads closed.",
  version: 0,
} as const;

const PRIVATE = { kind: "private" } as const;
const GARDEN = { id: sampleGoalId(), name: "Garden", sharing: PRIVATE };
const CHOIR = {
  id: sampleGoalId(),
  name: "Choir",
  sharing: { kind: "joined", owner: "Owner" },
} as const;
const REST = { active: true, nextTaskNumber: 1, passages: [] };

const MOVE_GOALS: readonly MoveGoal[] = [
  { ...REST, id: MORNINGS_ID, name: "Mornings", sharing: PRIVATE },
  { ...REST, ...GARDEN },
  { ...REST, ...CHOIR },
];

function essaySection(passage: Passage): GoalSection {
  return {
    kind: "essay",
    passage,
    essay: {
      wordGoal: WORD_GOAL,
      workDays: [2],
      today: "2026-12-18",
      nodes: [PARAGRAPH],
      citations: [],
      edited: [],
      days: [],
      notes: [],
    },
    moveGoals: MOVE_GOALS,
  };
}

const reads = vi.hoisted(() => ({
  readGoalPage: vi.fn<typeof import("@/server/features/goals/goal-page-reads.ts").readGoalPage>(),
}));
vi.mock(import("@/server/features/goals/goal-page-reads.ts"), () => reads);

const timerReads = vi.hoisted(() => ({
  readTimerOwnerName:
    vi.fn<typeof import("@/server/features/timer/current-timer-reads.ts").readTimerOwnerName>(),
}));
vi.mock(import("@/server/features/timer/current-timer-reads.ts"), () => timerReads);

const activityReads = vi.hoisted(() => ({
  readActivityNow:
    vi.fn<typeof import("@/server/features/health/health-reads.ts").readActivityNow>(),
}));
vi.mock(import("@/server/features/health/health-reads.ts"), () => activityReads);

const CODE = SKIRMISH_CODE.parse("7KQ4MX");

function beInFight(isFighting: boolean): void {
  const fight = sampleFight(NOW_START);
  const { skirmish, ...activity } = sampleActivity({ skirmishes: [fight] });
  activityReads.readActivityNow.mockResolvedValue({
    ...activity,
    skirmish: skirmish && { ...skirmish, code: CODE, isFighting },
  });
}

function openMornings(section: GoalSection): void {
  reads.readGoalPage.mockResolvedValue({ goal: MORNINGS, section });
}

async function trailAt(
  path: readonly string[],
  query?: Readonly<Record<string, string>>,
): Promise<readonly unknown[]> {
  const { breadcrumbs } = await headerBreadcrumbs(MEMBER, path, query);
  return breadcrumbs;
}

const HOME = { label: t("home.heading"), href: "/" };
const GOALS = { label: t("goalsPage.name"), href: "/goals" };
const YOUR_TIMER = t("timer.ownTitle");
const SHARED_TIMER = t("timer.sharedTitle");
const STAN = sampleUserId();
const INVALID_TIMER_PATHS = [
  ["timer", "25", "15", "0"],
  ["timer", "25"],
  ["timer", "user"],
  ["timer", "user", "x"],
  ["timer", "user", STAN, "x"],
  ["timer", "setup"],
];

const VISITORS = [
  {
    visitor: "a signed-in user",
    trailOf: (label: string) => [HOME, { label, isWide: true }],
    timerTrailAt: (path: readonly string[]) => trailAt(path),
  },
  {
    visitor: "a signed-out visitor",
    trailOf: (label: string) => [{ label }],
    timerTrailAt: (path: readonly string[]) => publicBreadcrumbs(t, path),
  },
];

describe("header breadcrumbs", () => {
  test("gives Home no trail, since its band shows places", async () => {
    await expect(trailAt([])).resolves.toStrictEqual([]);
  });

  describe.each(VISITORS)("for $visitor", ({ trailOf, timerTrailAt }) => {
    test("the Timer page is their own timer", async () => {
      await expect(timerTrailAt(["timer"])).resolves.toStrictEqual(trailOf(YOUR_TIMER));
      expect(timerReads.readTimerOwnerName).not.toHaveBeenCalled();
    });

    test("a shared timer has its owner's name", async () => {
      timerReads.readTimerOwnerName.mockResolvedValue("Stan");

      await expect(timerTrailAt(["timer", "user", STAN])).resolves.toStrictEqual(
        trailOf(t("timer.titleOf", { name: "Stan" })),
      );
      expect(timerReads.readTimerOwnerName).toHaveBeenCalledWith(STAN);
    });

    test("a shared timer without a name to show says that it is shared", async () => {
      timerReads.readTimerOwnerName.mockResolvedValue(undefined);
      await expect(timerTrailAt(["timer", "user", STAN])).resolves.toStrictEqual(
        trailOf(SHARED_TIMER),
      );

      timerReads.readTimerOwnerName.mockRejectedValue(new Error("down"));
      await expect(timerTrailAt(["timer", "user", STAN])).resolves.toStrictEqual(
        trailOf(SHARED_TIMER),
      );
    });

    test("an address that is no timer link stays Timer", async () => {
      await expect(Promise.all(INVALID_TIMER_PATHS.map(timerTrailAt))).resolves.toStrictEqual(
        INVALID_TIMER_PATHS.map(() => trailOf(t("timer.heading"))),
      );
      expect(timerReads.readTimerOwnerName).not.toHaveBeenCalled();
    });
  });

  test("a user's own shared timer is their own timer, also with capitals in its address", async () => {
    await expect(trailAt(["timer", "user", MEMBER.id])).resolves.toStrictEqual([
      HOME,
      { label: YOUR_TIMER, isWide: true },
    ]);
    await expect(trailAt(["timer", "user", MEMBER.id.toUpperCase()])).resolves.toStrictEqual([
      HOME,
      { label: YOUR_TIMER, isWide: true },
    ]);
    expect(timerReads.readTimerOwnerName).not.toHaveBeenCalled();
  });

  test("a fight has one trail, whether or not it has started, and Home only for someone signed in", async () => {
    const fight = { label: t("fights.heading") };
    beInFight(false);

    await expect(
      Promise.all([["fight"], ["s", "7KQ4MX"]].map((path) => trailAt(path))),
    ).resolves.toStrictEqual([
      [HOME, fight],
      [HOME, fight],
    ]);
    await expect(publicBreadcrumbs(t, ["s", "7KQ4MX"])).resolves.toStrictEqual([fight]);
  });

  test.each([
    { at: "Badlands during a fight", path: ["fight"], isFighting: true, hasOwnPanel: true },
    { at: "Badlands after a fight", path: ["fight"], isFighting: false, hasOwnPanel: false },
    { at: "the fight's own address", path: ["s", CODE], isFighting: true, hasOwnPanel: true },
    { at: "another fight", path: ["s", "7KQ4MY"], isFighting: true, hasOwnPanel: false },
  ])("$at has a panel of its own: $hasOwnPanel", async ({ path, isFighting, hasOwnPanel }) => {
    beInFight(isFighting);

    await expect(headerBreadcrumbs(MEMBER, path)).resolves.toMatchObject({ hasOwnPanel });
  });

  test("no other page asks about the fight", async () => {
    beInFight(true);

    await expect(headerBreadcrumbs(MEMBER, ["store"])).resolves.toMatchObject({
      hasOwnPanel: false,
    });
    await headerBreadcrumbs(MEMBER, ["fight", "live"]);
    expect(activityReads.readActivityNow).not.toHaveBeenCalled();
  });

  test("Monitor has its own trail, and no page below it", async () => {
    await expect(trailAt(["monitor"])).resolves.toStrictEqual([{ label: t("monitor.heading") }]);
    await expect(trailAt(["monitor", "x"])).resolves.toStrictEqual([]);
  });

  test("the steps to a new fight sit under Badlands", async () => {
    const fight = { label: t("fights.heading"), href: "/fight" };
    const live = { label: t("fights.modes.live.name") };

    await expect(trailAt(["fight", "live"])).resolves.toStrictEqual([
      HOME,
      fight,
      { ...live, isWide: false },
    ]);
    await expect(trailAt(["fight", "correspondence"])).resolves.toStrictEqual([
      HOME,
      fight,
      { label: t("fights.modes.correspondence.name"), isWide: true },
    ]);
    await expect(trailAt(["fight", "live", "gnome"])).resolves.toStrictEqual([
      HOME,
      fight,
      { ...live, href: "/fight/live" },
      { label: t("skirmish.startHeading") },
    ]);
  });

  test("a signed-out visitor gets the Credits' trail", async () => {
    await expect(publicBreadcrumbs(t, ["credits"])).resolves.toStrictEqual([
      { label: t("credits.heading") },
    ]);
  });

  test("a signed-out visitor gets no trail on a private page", async () => {
    await expect(
      Promise.all(
        [["goals"], ["goals", "x"], [], ["settings"]].map((path) => publicBreadcrumbs(t, path)),
      ),
    ).resolves.toStrictEqual([[], [], [], []]);
    expect(reads.readGoalPage).not.toHaveBeenCalled();
  });

  test("a goal's Overview crumb carries its details", async () => {
    openMornings(OVERVIEW);

    await expect(trailAt(["goals", MORNINGS_ID])).resolves.toStrictEqual([
      HOME,
      GOALS,
      { label: "Mornings", overview: MORNINGS },
    ]);
    expect(reads.readGoalPage).toHaveBeenCalledWith(MEMBER.id, MORNINGS_ID, {
      section: "overview",
    });
  });

  test("an old address of a collection has its goal's trail", async () => {
    openMornings({ kind: "collection" });

    await expect(trailAt(["goals", MORNINGS_ID, CHORES.id])).resolves.toStrictEqual([
      HOME,
      GOALS,
      { label: "Mornings", overview: MORNINGS },
    ]);
  });

  test("a missing passage's trail ends at its goal's Overview", async () => {
    openMornings({ kind: "missing", movedTo: null });

    await expect(trailAt(["goals", MORNINGS_ID, CHORES.id])).resolves.toStrictEqual([
      HOME,
      GOALS,
      { label: "Mornings", overview: MORNINGS },
    ]);
  });

  test.each([
    { shown: "an essay", query: {} },
    {
      shown: "a paragraph that is gone",
      query: { paragraph: sampleNodeId() },
    },
    {
      shown: "a new paragraph whose place is gone",
      query: { paragraph: "new", after: sampleNodeId() },
    },
  ])("the crumb for $shown carries the essay's settings", async ({ query }) => {
    openMornings(essaySection(RIVERS));
    const trail = await trailAt(["goals", MORNINGS_ID, RIVERS.id], query);

    expect(trail.at(-1)).toStrictEqual({
      label: "Rivers",
      passage: {
        id: RIVERS.id,
        settings: {
          essay: { goalId: MORNINGS_ID, essayId: RIVERS.id },
          title: "Rivers",
          wordGoal: WORD_GOAL,
          workDays: [2],
          goalName: "Mornings",
          destinations: [GARDEN, CHOIR],
        },
      },
    });
  });

  test("the Members page sits under its goal", async () => {
    openMornings({
      kind: "members",
      people: {
        owner: { id: MEMBER.id, displayName: "Owner" },
        members: [],
        invited: [],
      },
    });

    await expect(trailAt(["goals", MORNINGS_ID, "members"])).resolves.toStrictEqual([
      HOME,
      GOALS,
      { label: "Mornings", href: `/goals/${MORNINGS_ID}` },
      { label: t("goalMembers.heading") },
    ]);
  });

  test("the History page sits under its goal", async () => {
    openMornings({
      kind: "history",
      history: {
        goalId: MORNINGS_ID,
        today: "2026-12-18",
        habits: [],
        writing: [],
        finished: [],
      },
    });

    await expect(trailAt(["goals", MORNINGS_ID, "history"])).resolves.toStrictEqual([
      HOME,
      GOALS,
      { label: "Mornings", href: `/goals/${MORNINGS_ID}` },
      { label: t("goalHistory.title") },
    ]);
  });

  test.each([
    { name: t("essay.export"), query: { export: "1" } },
    { name: t("essay.paragraphHeading"), query: { paragraph: PARAGRAPH.id } },
    { name: t("essay.paragraphHeading"), query: { paragraph: "new" } },
  ])("an essay's page sits under the essay: $query", async ({ name, query }) => {
    openMornings(essaySection(RIVERS));

    await expect(trailAt(["goals", MORNINGS_ID, RIVERS.id], query)).resolves.toStrictEqual([
      HOME,
      GOALS,
      { label: "Mornings", href: `/goals/${MORNINGS_ID}` },
      {
        label: "Rivers",
        href: `/goals/${MORNINGS_ID}/${RIVERS.id}`,
      },
      { label: name },
    ]);
  });

  test("exposes no private name or parent for foreign or unknown ids", async () => {
    reads.readGoalPage.mockResolvedValue(undefined);
    const trails = await Promise.all(
      ["goals", "settings", "missing"].map((section) => trailAt([section, "foreign"])),
    );

    expect(trails).toStrictEqual(trails.map(() => []));
    expect(reads.readGoalPage).toHaveBeenCalledWith(MEMBER.id, "foreign", {
      section: "overview",
    });
    await expect(trailAt(["missing"])).resolves.toStrictEqual([]);
  });

  test("an item sits under its goal", async () => {
    openMornings({
      kind: "item",
      passage: CHORES,
      item: sampleTask({ id: sampleTaskId(), text: "Sweep the hall" }),
      history: { since: "2026-04-01", checkOffs: [] },
      today: "2026-04-12",
      moveGoals: [],
    });

    await expect(trailAt(["goals", MORNINGS_ID, sampleTaskId()])).resolves.toStrictEqual([
      HOME,
      GOALS,
      { label: "Mornings", href: `/goals/${MORNINGS_ID}` },
      { label: "Sweep the hall" },
    ]);
  });

  test("addresses that a goal has no page for, or that moved, have no trail", async () => {
    await expect(trailAt(["goals", MORNINGS_ID, "notes"])).resolves.toStrictEqual([]);
    await expect(trailAt(["goals", MORNINGS_ID, CHORES.id, "notes"])).resolves.toStrictEqual([]);
    await expect(trailAt(["goals", MORNINGS_ID], { section: CHORES.id })).resolves.toStrictEqual(
      [],
    );
    expect(reads.readGoalPage).not.toHaveBeenCalled();
  });
});
