import { expect, test } from "vitest";
import { type Locator, page } from "vitest/browser";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { GoalWhy } from "@/web/features/goals/goal-why.tsx";

function why(): Locator {
  return page.getByRole(...named("region", t("goalOverview.why.title")));
}

test("the why sits beside the ways to the goal's members and settings", async () => {
  await renderInSite(<GoalWhy goal={FOX_GOAL} />);

  await expect.element(why().getByText(FOX_GOAL.motivation ?? "")).toBeVisible();
  await expect
    .element(why().getByRole(...named("link", t("goalMembers.heading"))))
    .toHaveAttribute("href", goalPath(FOX_GOAL.id, "members"));

  await why()
    .getByRole(...named("button", t("goal.settings")))
    .click();

  await expect
    .element(page.getByRole(...named("textbox", t("goalWhy.label"))))
    .toHaveValue(FOX_GOAL.motivation);
});
