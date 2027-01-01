import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click, fill, open } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";

const HOUSE = "House";
const CALL = "Call Mum";
const CLEAN = "Clean the bathroom";

function card(page: Page): Locator {
  return page.getByRole(...named("region", t("home.widgets.recurring.name")));
}

async function addDialog(page: Page): Promise<Locator> {
  await click(card(page).getByRole(...named("button", t("home.addTask"))));
  return page.getByRole(...named("dialog", t("home.addTask")));
}

function field(row: Locator): Locator {
  return row.getByRole(...named("textbox", t("habitWords.task")));
}

test.describe("adding a habit on Home", () => {
  test("adds a habit with a weekly aim to the default goal", async ({
    account,
    page,
    testData,
  }) => {
    const goal = await testData.goal(HOUSE);
    await testData.task(goal, CALL, "weekly");
    const { habits } = await startingPassages(account.id, goal.id);
    await logIn(page, account);
    const row = await addDialog(page);
    await expect(field(row)).toBeFocused();
    await click(row.getByRole(...named("radio", t("schedule.per.weekly"))));
    await fill(field(row), CLEAN);
    await click(row.getByRole(...named("button", t("home.add"))));

    const ofHouse = card(page).getByRole(...named("table", t("home.habitsOf", { goal: HOUSE })));
    const added = ofHouse.getByRole("row").filter({ hasText: CLEAN });
    const count = t("schedule.count.weekly", { times: 0, aim: 1 });
    await expect(added.getByText(count)).toBeVisible();
    const taskAdded = t("home.taskAdded", {
      text: CLEAN,
      goal: HOUSE,
    });
    await expect(page.getByRole("status").filter({ hasText: taskAdded })).toHaveText(taskAdded);
    await expect(row).toBeHidden();
    await expect(card(page).getByRole(...named("button", t("home.addTask")))).toBeFocused();

    await open(page, goalPath(goal.id, habits.id));
    const task = page.getByRole("listitem").filter({ hasText: CLEAN });
    await expect(task.getByText(count)).toBeVisible();
  });
});
