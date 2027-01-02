import { describe, expect, test } from "vitest";
import { type Locator, page } from "vitest/browser";
import { HOME, NEW_HOME } from "#storybook/shared/home.ts";
import { ADD_GOALS, FIRST_STEP } from "#tests/runners/vitest/browser/shared/no-goals-text.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  PHONE_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  FERN,
  SKETCH,
  SKETCH_ID,
  STREAK_GOAL,
  STRETCH,
  STRETCH_ID,
} from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { sampleGoalId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type {
  GoalConsistency,
  ItemConsistency,
  TaskConsistency,
} from "@/domain/features/streaks/consistency.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";
import { MonitorPage } from "@/web/features/streaks/monitor-page.tsx";

const RISING: ItemConsistency & { readonly kind: "habit" } = {
  id: STRETCH_ID,
  kind: "habit",
  name: STRETCH,
  days: [1, 2],
  aim: { times: 5, cadence: "weekly" },
  weekdays: [40, 30, 0, 0, 0, 0, 0].map((done, place) => ({
    done,
    of: 52,
    scheduled: place < 2,
  })),
  average: { unit: "week", average: 4.44, line: [0.4, 0.5, 0.6], change: 1.4 },
  total: undefined,
};
const NEW: GoalConsistency["items"][number] = {
  ...RISING,
  id: SKETCH_ID,
  name: SKETCH,
  average: { unit: "week", average: undefined, line: [], change: undefined },
};
const TASK: TaskConsistency = {
  id: FERN.id,
  kind: "task",
  name: FERN.text,
  days: EVERY_DAY,
  doneOn: "2026-11-23",
};
const OTHER = { id: sampleGoalId(), name: "A quiet garden" };
const GOALS: readonly GoalConsistency[] = [
  { goal: STREAK_GOAL, items: [RISING, NEW] },
  { goal: OTHER, items: [TASK] },
];

function itemsOf(goal: string): Locator {
  return page.getByRole(...named("table", t("consistency.itemsOf", { goal })));
}

test("shows each goal's items apart, with how often and on which days they're done", async () => {
  await render(inPageFrame(<ConsistencyMonitor goals={GOALS} />));
  const habits = itemsOf(STREAK_GOAL.name);

  await expect
    .element(
      habits.getByRole(
        ...named(
          "img",
          t("consistency.circle", { item: STRETCH, done: 40, of: 52, weekday: "Monday" }),
        ),
      ),
    )
    .toBeVisible();
  await expect
    .element(
      habits.getByRole(
        ...named("img", t("consistency.unscheduled", { item: STRETCH, weekday: "Sunday" })),
      ),
    )
    .toBeVisible();
  await expect.element(habits.getByText("4.4×")).toBeVisible();
  await expect
    .element(habits.getByText(t("consistency.up", { amount: "1.4" })))
    .not.toBeInTheDocument();
  await expect.element(habits.getByText(FERN.text)).not.toBeInTheDocument();
  await expect
    .element(habits.getByRole(...named("link", STRETCH)))
    .toHaveAttribute("href", goalPath(STREAK_GOAL.id, STRETCH_ID));
});

test("a finished task shows the day it was done", async () => {
  await render(inPageFrame(<ConsistencyMonitor goals={GOALS} />));
  const task = itemsOf(OTHER.name);

  await expect
    .element(
      task.getByRole(
        ...named("img", t("consistency.taskDone", { item: FERN.text, weekday: "Monday" })),
      ),
    )
    .toBeVisible();
  await expect.element(task.getByText("2026-11-23")).toBeVisible();
});

test("fits a phone", async () => {
  await setViewport(PHONE_VIEWPORT);
  await render(inPageFrame(<ConsistencyMonitor goals={GOALS} />));
  const table = await itemsOf(STREAK_GOAL.name).findElement();

  expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth);
});

test("says what it shows when no goal has an item", async () => {
  await render(<ConsistencyMonitor goals={[]} />);

  await expect.element(page.getByText(t("consistency.noItems"))).toBeVisible();
});

describe("the Monitor page", () => {
  test("shows the items of the active goals straight on the page", async () => {
    await renderInSite(inPageFrame(<MonitorPage items={HOME} />));

    for (const { name } of HOME.goals) {
      await expect.element(itemsOf(name)).toBeVisible();
    }
    await expect.element(page.getByRole("region")).not.toBeInTheDocument();
  });

  test("says what to add when the active goals have no items", async () => {
    await renderInSite(
      inPageFrame(<MonitorPage items={{ ...HOME, tasks: [], parts: [], records: [] }} />),
    );

    await expect.element(page.getByText(t("consistency.noItems"))).toBeVisible();
  });

  test("without an active goal, says only what to do first, and adds a goal", async () => {
    await renderInSite(inPageFrame(<MonitorPage items={NEW_HOME} />));

    await expect.element(page.getByRole("main")).toHaveTextContent(FIRST_STEP);
    expect(page.getByRole("main").element().textContent).toBe(FIRST_STEP);

    await page.getByRole(...named("button", ADD_GOALS)).click();

    await expect.element(page.getByRole(...named("dialog", t("newGoal.title")))).toBeVisible();
  });
});
