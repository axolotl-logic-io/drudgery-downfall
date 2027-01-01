import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  open,
  revisit,
  select,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

const TASKS = t("passages.kinds.task");

test.describe("moving a task", () => {
  test("to another goal puts it in that goal’s Tasks, and it stays there after a reload", async ({
    account,
    page,
    testData,
  }) => {
    const goal = await testData.goal("Travel");
    const other = await testData.goal("Paperwork");
    const task = await testData.task(goal, "Renew the passport");
    await logIn(page, account, `/goals/${goal.id}`);
    const header = page.getByRole("banner");
    const settings = header.getByRole(...named("button", t("goal.settings")));
    const tasks = page.getByRole(...named("list", TASKS));
    await click(tasks.getByRole(...named("link", task.text)));
    const back = page
      .getByRole(...named("navigation", t("site.breadcrumbs")))
      .getByRole(...named("link", goal.name));
    await expect(back).toBeVisible();
    await expect(settings).toHaveCount(0);
    await click(back);
    await expect(settings).toBeVisible();
    const taskRow = tasks.getByRole("listitem").filter({ hasText: task.text });
    const actions = taskRow.getByRole(
      ...named("button", t("passages.actions", { text: task.text })),
    );
    await click(actions);
    await click(page.getByRole(...named("menuitem", t("taskWords.move.menu"))));

    const move = page.getByRole(...named("dialog", t("taskWords.move.title")));
    await select(move.getByRole(...named("combobox", t("passages.fields.goal"))), {
      label: other.name,
    });
    await click(move.getByRole(...named("button", t("taskWords.move.title"))));
    await expect(move).toHaveCount(0);
    await expect(taskRow).toHaveCount(0);
    await open(page, `/goals/${other.id}`);
    await expect(settings).toBeVisible();
    const moved = tasks.getByText(task.text, { exact: true });
    await expect(moved).toBeVisible();
    await revisit(page, "reload");
    await expect(moved).toHaveCount(1);
  });
});
