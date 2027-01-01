import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { GOALS_PATH, NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { GoalsWidget } from "@/web/features/goals/goals-widget.tsx";

const WHY = "Foxes are the first animal I ever drew.";

test("shows each goal's why and its days of activity, and leads to the goal", async () => {
  const { id, name } = FOX_GOAL;
  await render(<GoalsWidget goals={[{ id, name, motivation: WHY, activeDays: 3 }]} />);

  await expect
    .element(page.getByRole(...named("link", name)))
    .toHaveAttribute("href", goalPath(id));
  await expect.element(page.getByText(WHY)).toBeVisible();
  await expect
    .element(page.getByText(t("goalsWidget.activeDays", { count: 3, days: 7 })))
    .toBeVisible();
});

test("without an active goal, leads to the goals and to a new one", async () => {
  await render(<GoalsWidget goals={[]} />);
  const links = page.getByRole("link");

  await expect.element(links.first()).toHaveAttribute("href", NEW_GOAL_PATH);
  await expect.element(links.last()).toHaveAttribute("href", GOALS_PATH);
});
