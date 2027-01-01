import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click, revisit, select } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

const HABITS = t("passages.kinds.habit");
const TASKS = t("passages.kinds.task");

test.describe("moving a task", () => {
  test("to Habits turns it into a habit, and it stays there after a reload", async ({
    account,
    page,
    testData,
  }) => {
    const goal = await testData.goal("Travel");
    const task = await testData.task(goal, "Renew the passport");
    await logIn(page, account, `/goals/${goal.id}`);
    const header = page.getByRole("banner");
    const settings = header.getByRole(...named("button", t("goal.settings")));
    await click(page.getByRole(...named("region", TASKS)).getByRole(...named("link", TASKS)));
    const back = page
      .getByRole(...named("navigation", t("site.breadcrumbs")))
      .getByRole(...named("link", goal.name));
    await expect(back).toBeVisible();
    await expect(settings).toHaveCount(0);
    const tasks = page.getByRole(...named("list", TASKS));
    const taskRow = tasks.getByRole("listitem").filter({ hasText: task.text });
    const actions = taskRow.getByRole(
      ...named("button", t("passages.actions", { text: task.text })),
    );
    await click(actions);
    await click(page.getByRole(...named("menuitem", t("taskWords.move.menu"))));

    const move = page.getByRole(...named("dialog", t("taskWords.move.title")));
    await select(move.getByRole(...named("combobox", t("passages.fields.collection"))), {
      label: HABITS,
    });
    await click(move.getByRole(...named("button", t("taskWords.move.title"))));
    await expect(taskRow).toHaveCount(0);
    await click(back);
    await expect(settings).toBeVisible();
    const habits = page.getByRole(...named("list", HABITS));
    const moved = habits.getByText(task.text, { exact: true });
    await expect(moved).toBeVisible();
    await revisit(page, "reload");
    await expect(moved).toHaveCount(1);
    await expect(taskRow).toHaveCount(0);
  });
});
