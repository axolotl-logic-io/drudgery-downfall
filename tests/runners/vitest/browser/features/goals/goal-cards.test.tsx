import type { ComponentProps, JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { closeNotification } from "#tests/runners/vitest/browser/shared/notification-locator-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import {
  EMPTY_HOME,
  type HomeSample,
  sampleHomeGoal,
  sampleHomePart,
  sampleHomeTask,
} from "#tests/shared/home-test-kit.ts";
import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import { goalSuggestions } from "@/rules/features/goals/goal-suggestions.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { GoalCards } from "@/web/features/goals/goal-cards.tsx";
import { dayName } from "@/web/shared/utils/calendar-days.ts";

const TODAY = "2026-12-23";
const HABITS = samplePassage({ id: samplePassageId(), name: null, type: "habit" });
const TASKS = samplePassage({ id: samplePassageId(), name: null, type: "task" });

function goal(name: string, status: GoalStatus): Goal {
  return {
    id: sampleGoalId(),
    name,
    createdAt: new Date("2026-06-01T12:00:00Z"),
    status,
    sharing: { kind: "private" },
  };
}

const GARDEN = goal("Garden", "active");
const LIFE = goal("Life", "active");
const THESIS = goal("Thesis", "active");
const COMPLETED = goal("Save rent", "completed");
const POSTPONED = goal("Learn Piano", "postponed");
const DELETED = goal("Old Drafts", "deleted");

const SEEDS = sampleHomeTask({
  goalId: GARDEN.id,
  id: sampleTaskId(),
  text: "Order seeds",
  passage: TASKS,
});
const WALK = sampleHomeTask({
  goalId: LIFE.id,
  id: sampleTaskId(),
  text: "Walk",
  taskNumber: 4,
  passage: HABITS,
});
const RIVERS = sampleHomePart({
  goalId: THESIS.id,
  id: samplePassageId(),
  name: "Rivers",
  type: "essay",
});

function suggestionsOf(home: Partial<HomeSample>): ComponentProps<typeof GoalCards>["suggestions"] {
  return goalSuggestions({
    ...EMPTY_HOME,
    goals: [GARDEN, LIFE, THESIS].map(({ id, name }) => sampleHomeGoal({ id, name, today: TODAY })),
    ...home,
  });
}

const SUGGESTIONS = suggestionsOf({ tasks: [SEEDS, WALK], parts: [RIVERS] });

function cards(
  goals: readonly Goal[],
  suggestions: ComponentProps<typeof GoalCards>["suggestions"] = [],
): JSX.Element {
  return <GoalCards goals={goals} suggestions={suggestions} />;
}

function card({ name }: Goal): Locator {
  return page.getByRole("listitem").filter({ has: page.getByRole(...named("link", name)) });
}

function goalNames(): readonly string[] {
  return page
    .getByRole("heading", { level: 2 })
    .getByRole("link")
    .elements()
    .map(({ textContent }) => textContent);
}

function hiddenSwitch(action: "hide" | "show"): Locator {
  return page.getByRole(...named("button", t(`goalsPage.${action}Hidden`)));
}

function seedsBox(checkedOff: boolean): Locator {
  return page.getByRole(
    ...named(
      "checkbox",
      t("passages.toggle", { text: SEEDS.text, checkedOff: String(checkedOff) }),
    ),
  );
}

function walkDay(count: number): Locator {
  return card(LIFE).getByRole(
    ...named("button", t("goalHistory.square", { habit: WALK.text, day: dayName(TODAY), count })),
  );
}

describe("the cards of the Goals page", () => {
  test("show the goals that aren't active, with their status, only while someone asks for them", async () => {
    await renderInSite(cards([POSTPONED, GARDEN, COMPLETED, DELETED]));

    expect(goalNames()).toStrictEqual(["Garden"]);

    await hiddenSwitch("show").click();

    await expect.element(hiddenSwitch("hide")).toHaveAttribute("aria-expanded", "true");
    expect(goalNames()).toStrictEqual(["Garden", "Learn Piano", "Save rent", "Old Drafts"]);
    for (const [hidden, status] of [
      [POSTPONED, "postponed"],
      [COMPLETED, "completed"],
      [DELETED, "deleted"],
    ] as const) {
      await expect
        .element(card(hidden).getByText(t(`goalStatus.tags.${status}`), { exact: true }))
        .toBeVisible();
    }

    await hiddenSwitch("hide").click();

    await expect.element(hiddenSwitch("show")).toHaveAttribute("aria-expanded", "false");
    expect(goalNames()).toStrictEqual(["Garden"]);
  });

  test("offer to show no goals when none are hidden", async () => {
    await renderInSite(cards([GARDEN]));

    await expect.element(card(GARDEN)).toBeVisible();
    await expect.element(hiddenSwitch("show")).not.toBeInTheDocument();
  });

  test("say that every goal is hidden, until someone shows them", async () => {
    await renderInSite(cards([POSTPONED]));
    const allHidden = page.getByText(
      t("goalsPage.allHidden", { show: t("goalsPage.showHidden"), button: t("newGoal.open") }),
    );

    await expect.element(allHidden).toBeVisible();

    await hiddenSwitch("show").click();

    await expect.element(card(POSTPONED)).toBeVisible();
    await expect.element(allHidden).not.toBeInTheDocument();
  });

  test("give way to how to add a goal for someone without any", async () => {
    await renderInSite(cards([]));

    await expect
      .element(page.getByText(t("goalsPage.none", { button: t("newGoal.open") })))
      .toBeVisible();
    await expect.element(page.getByRole(...named("link", t("newGoal.open")))).toBeVisible();
  });

  test("each lead to one thing to do, or say that nothing is left", async () => {
    await renderInSite(
      cards([GARDEN, THESIS, LIFE], suggestionsOf({ tasks: [SEEDS], parts: [RIVERS] })),
    );

    await expect
      .element(card(GARDEN).getByRole(...named("link", SEEDS.text)))
      .toHaveAttribute("href", goalPath(GARDEN.id, SEEDS.id));
    await expect
      .element(card(THESIS).getByRole(...named("link", "Rivers")))
      .toHaveAttribute("href", goalPath(THESIS.id, RIVERS.id));
    await expect.element(card(LIFE).getByText(t("goalsPage.nothingLeft"))).toBeVisible();
  });
});

describe("working on a suggestion", () => {
  test("checking a task off saves, and so does taking that back", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    const { rerender } = await renderInSite(cards([GARDEN], SUGGESTIONS));

    await seedsBox(false).click();

    await expect.element(seedsBox(true)).toBeChecked();
    await expect(check.called).resolves.toStrictEqual([
      {
        goalId: GARDEN.id,
        passageId: TASKS.id,
        change: { kind: "check", id: SEEDS.id, checkedOff: true },
      },
    ]);

    check.answer(savedWithHistory(GARDEN.id, TASKS.id, 1));
    const done = { ...SEEDS, checkedOff: true, checkedOffOn: TODAY };
    await rerender(cards([GARDEN], suggestionsOf({ tasks: [done] })));

    await expect.element(seedsBox(true)).toBeChecked();

    const uncheck = holdAction(vi.mocked(changeTaskAction));
    await seedsBox(true).click();

    await expect.element(seedsBox(false)).not.toBeChecked();
    await expect(uncheck.called).resolves.toMatchObject([
      { change: { kind: "check", id: SEEDS.id, checkedOff: false } },
    ]);

    uncheck.answer(savedWithHistory(GARDEN.id, TASKS.id, 2));
  });

  test("a check-off that can't be saved says so, and goes back", async () => {
    vi.mocked(changeTaskAction).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await renderInSite(cards([GARDEN], SUGGESTIONS));

    await seedsBox(false).click();

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("passages.changeFailed"));
    await expect.element(seedsBox(false)).not.toBeChecked();
  });

  test("adding a time to a habit saves it for today, without a notification", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(cards([LIFE], SUGGESTIONS));

    await walkDay(0).click();
    await page.getByRole(...named("menuitem", t("goalHistory.addTime"))).click();

    await expect(mark.called).resolves.toStrictEqual([
      { goalId: LIFE.id, number: 4, date: TODAY, done: true },
    ]);

    mark.answer(savedWithHistory(LIFE.id, HABITS.id, 1));

    // The cards still have the old count, so it comes back once the save has ended.
    await expect.element(walkDay(0)).toBeVisible();
    await expect.element(closeNotification()).not.toBeInTheDocument();
  });

  test("leaves each card where it was, though the goal is now the newest one", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    const { rerender } = await renderInSite(cards([LIFE, GARDEN], SUGGESTIONS));
    await seedsBox(false).click();
    check.answer(savedWithHistory(GARDEN.id, TASKS.id, 1));

    await rerender(cards([THESIS, GARDEN, LIFE], SUGGESTIONS));

    await expect.element(card(THESIS)).toBeVisible();
    expect(goalNames()).toStrictEqual(["Life", "Garden", "Thesis"]);
  });
});
