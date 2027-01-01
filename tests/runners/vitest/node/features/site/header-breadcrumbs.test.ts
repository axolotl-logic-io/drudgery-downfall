import { describe, expect, test, vi } from "vitest";
import { SIGNED_IN_USER as MEMBER } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import {
  sampleGoalId,
  sampleNodeId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { zoteroPassage } from "#tests/runners/vitest/shared/zotero/reference-test-kit.ts";
import { sampleTask } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { LABEL_ID } from "@/domain/features/passages/label.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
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
  kind: "overview",
  folio: { passages: [], pins: [], tallies: undefined, labels: [] },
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
const REST = { active: true, nextTaskNumber: 1, labels: [], passages: [] };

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
      collections: [],
    },
    moveGoals: MOVE_GOALS,
  };
}

const reads = vi.hoisted(() => ({
  readGoalPage: vi.fn<typeof import("@/server/features/goals/goal-page-reads.ts").readGoalPage>(),
}));
vi.mock(import("@/server/features/goals/goal-page-reads.ts"), () => reads);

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
const TIMER = { label: t("timer.heading") };
const TIMER_PATHS = [
  ["timer"],
  ["timer", "25", "15", "0"],
  ["timer", "25"],
  ["timer", "user", "x"],
  ["timer", "setup"],
];

describe("header breadcrumbs", () => {
  test("gives Home no trail, since its band shows places", async () => {
    await expect(trailAt([])).resolves.toStrictEqual([]);
  });

  test("every Timer page's trail is Home, then Timer", async () => {
    await expect(Promise.all(TIMER_PATHS.map((path) => trailAt(path)))).resolves.toStrictEqual(
      TIMER_PATHS.map(() => [HOME, TIMER]),
    );
  });

  test("a fight has one trail, whether or not it has started", async () => {
    const fight = { label: t("fights.heading") };

    await expect(
      Promise.all([["fight"], ["s", "7KQ4MX"]].map((path) => trailAt(path))),
    ).resolves.toStrictEqual([
      [HOME, fight],
      [HOME, fight],
    ]);
    expect(publicBreadcrumbs(t, ["s", "7KQ4MX"])).toStrictEqual([fight]);
  });

  test("the steps to a new fight sit under Fight", async () => {
    const fight = { label: t("fights.heading"), href: "/fight" };
    const live = { label: t("fights.modes.live.name") };

    await expect(trailAt(["fight", "live"])).resolves.toStrictEqual([HOME, fight, live]);
    await expect(trailAt(["fight", "live", "gnome"])).resolves.toStrictEqual([
      HOME,
      fight,
      { ...live, href: "/fight/live" },
      { label: t("skirmish.startHeading") },
    ]);
  });

  test("a signed-out visitor gets the Credits' trail", () => {
    expect(publicBreadcrumbs(t, ["credits"])).toStrictEqual([{ label: t("credits.heading") }]);
  });

  test("a signed-out visitor gets the Timer's trails and no other", () => {
    expect(TIMER_PATHS.map((path) => publicBreadcrumbs(t, path))).toStrictEqual(
      TIMER_PATHS.map(() => [TIMER]),
    );
    expect(
      [["goals"], ["goals", "x"], [], ["settings"]].map((path) => publicBreadcrumbs(t, path)),
    ).toStrictEqual([[], [], [], []]);
    expect(reads.readGoalPage).not.toHaveBeenCalled();
  });

  test("a new goal's page comes under Goals, and the review page stands alone", async () => {
    await expect(trailAt(["goals", "new"])).resolves.toStrictEqual([
      HOME,
      GOALS,
      { label: t("newGoal.title") },
    ]);
    await expect(trailAt(["review"])).resolves.toStrictEqual([{ label: t("review.title") }]);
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
      citing: false,
    });
  });

  test("a collection's crumb is under its goal, and carries the goal's labels", async () => {
    const labels = [{ id: LABEL_ID.parse(crypto.randomUUID()), name: "Studio", position: 0 }];
    openMornings({
      kind: "list",
      passage: CHORES,
      contents: [],
      moveGoals: [{ ...REST, id: MORNINGS_ID, name: "Mornings", sharing: PRIVATE, labels }],
    });

    await expect(trailAt(["goals", MORNINGS_ID, CHORES.id])).resolves.toStrictEqual([
      HOME,
      GOALS,
      { label: "Mornings", href: `/goals/${MORNINGS_ID}` },
      {
        label: t("passages.kinds.task"),
        passage: { id: CHORES.id, settings: { goalId: MORNINGS_ID, labels } },
      },
    ]);
    expect(reads.readGoalPage).toHaveBeenCalledWith(MEMBER.id, MORNINGS_ID, {
      section: CHORES.id,
      citing: false,
    });
  });

  test("a missing passage's trail ends at its goal's Overview", async () => {
    openMornings({ kind: "missing", labelCollection: null, movedTo: null });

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

  test("a Zotero list's crumb carries its settings, except for a member who joined", async () => {
    const passage: Passage = {
      ...CHORES,
      name: "Reading",
      type: "zotero-collection",
    };
    const zotero = { ...zoteroPassage(), passage };
    const section: GoalSection = { kind: "zotero", passage, zotero, moveGoals: MOVE_GOALS };
    async function lastCrumb(): Promise<unknown> {
      const trail = await trailAt(["goals", MORNINGS_ID, passage.id]);
      return trail.at(-1);
    }

    openMornings(section);

    await expect(lastCrumb()).resolves.toStrictEqual({
      label: "Reading",
      passage: {
        id: passage.id,
        settings: {
          goalId: MORNINGS_ID,
          zotero: {
            passage,
            collectionName: zotero.collectionName,
            checkable: zotero.checkable,
            workDays: zotero.workDays,
          },
          goalName: "Mornings",
          destinations: [GARDEN],
        },
      },
    });

    reads.readGoalPage.mockResolvedValue({
      goal: {
        ...MORNINGS,
        sharing: { kind: "joined", owner: "Owner" },
      },
      section,
    });

    await expect(lastCrumb()).resolves.toStrictEqual({ label: "Reading" });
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
      citing: false,
    });
    await expect(trailAt(["missing"])).resolves.toStrictEqual([]);
  });

  test("an item sits under its collection", async () => {
    openMornings({
      kind: "item",
      passage: CHORES,
      item: sampleTask({ id: sampleTaskId(), text: "Sweep the hall" }),
      history: { since: "2026-04-01", checkOffs: [], totals: [] },
      today: "2026-04-12",
      moveGoals: [],
    });

    await expect(trailAt(["goals", MORNINGS_ID, sampleTaskId()])).resolves.toStrictEqual([
      HOME,
      GOALS,
      { label: "Mornings", href: `/goals/${MORNINGS_ID}` },
      { label: t("passages.kinds.task"), href: `/goals/${MORNINGS_ID}/${CHORES.id}` },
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
