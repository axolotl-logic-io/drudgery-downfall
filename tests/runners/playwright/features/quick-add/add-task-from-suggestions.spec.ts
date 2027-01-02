import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { noonZone } from "#tests/runners/playwright/shared/noon-zone-test-kit.ts";
import { openDialog } from "#tests/runners/playwright/shared/open-dialog-test-kit.ts";
import { quickAdd } from "#tests/runners/playwright/shared/parts/quick-add/playwright.ts";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { writeAndReadPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { weekdayNumber } from "@/rules/features/schedules/schedule.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { localDate } from "@/shared/local-date.ts";

const HOUSE = "House";

function suggestions(page: Page): Locator {
  return page.getByRole(...named("region", t("home.widgets.inbox.name")));
}

function addButton(page: Page): Locator {
  return page.getByRole(...named("button", t("home.addTask")));
}

function listed(page: Page, text: string): Locator {
  return suggestions(page).getByText(text, { exact: true });
}

test.describe("the tasks in Suggestions", () => {
  test("a one-off task shows only on its days", async ({ account, page, testData }) => {
    const goal = await testData.goal(HOUSE);
    const { tasks } = await startingPassages(account.id, goal.id);
    const today = weekdayNumber(localDate(new Date(), noonZone()));
    const due = { text: "Call the plumber", days: [today] };
    const others = [
      { text: "Water the lawn", days: EVERY_DAY.filter((day) => day !== today) },
      { text: "Paint the fence", days: [] },
    ];
    for (const { text, days } of [due, ...others]) {
      await writeAndReadPassage(account.id, goal.id, tasks.id, {
        kind: "add",
        text,
        schedule: { days },
      });
    }
    await logIn(page, account);
    await expect(listed(page, due.text)).toBeVisible();
    for (const { text } of others) {
      await expect(listed(page, text)).toHaveCount(0);
    }
  });

  test("Add Subgoal opens Quick Add, and what it adds shows right away", async ({
    account,
    page,
    testData,
  }) => {
    await testData.goal(HOUSE);
    await logIn(page, account);
    const dialog = await openDialog("suggestions.addTask", addButton(page), quickAdd.dialog(page));
    await expect(quickAdd.text(dialog)).toBeFocused();
    const added = { task: "Renew the passport", habit: "Clean the bathroom" } as const;
    for (const kind of ["task", "habit"] as const) {
      await quickAdd.add(dialog, added[kind], kind);
      await expect(dialog.getByRole("status")).toHaveText(
        t("quickAdd.saved", { collection: t(`passages.kinds.${kind}`), goal: HOUSE }),
      );
    }
    await click(dialog.getByRole(...named("button", t("quickAdd.close"))));
    await expect(dialog).toBeHidden();
    await expect(addButton(page)).toBeFocused();
    await expect(listed(page, added.task)).toBeVisible();
    await expect(
      suggestions(page)
        .getByRole(...named("table", t("home.habitsOf", { goal: HOUSE })))
        .getByRole("row")
        .filter({ hasText: added.habit }),
    ).toBeVisible();
  });
});
