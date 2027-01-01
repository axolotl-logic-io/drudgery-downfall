import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { quickAdd } from "#tests/runners/playwright/shared/parts/quick-add/playwright.ts";
import { revisit } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

const HABITS = t("passages.kinds.habit");
const TASKS = t("passages.kinds.task");

test.describe("adding an item with Quick Add", () => {
  test("saves it in the chosen collection of the goal, and not in another", async ({
    account,
    page,
    testData,
  }) => {
    const goal = await testData.goal("Pottery");
    const note = "Sketch the blue bowl";
    await logIn(page, account, `/goals/${goal.id}`);
    const dialog = await quickAdd.open(page);
    await quickAdd.add(dialog, note, "habit");
    await expect(dialog.getByRole("status")).toHaveText(
      t("quickAdd.saved", { collection: HABITS, goal: goal.name }),
    );
    await expect(quickAdd.text(dialog)).toHaveValue("");
    await revisit(page, "reload");
    const habits = page.getByRole(...named("region", HABITS));
    await expect(habits.getByText(note, { exact: true })).toHaveCount(1);
    const tasks = page.getByRole(...named("region", TASKS));
    await expect(tasks.getByText(note, { exact: true })).toHaveCount(0);
  });
});
