import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  fill,
  open,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { STARTING_PASSAGE } from "#tests/shared/create-grimoire-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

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

async function repeatWeekly(page: Page, dialog: Locator): Promise<void> {
  await click(
    dialog.getByRole(
      ...named(
        "button",
        t("cadence.menu", { choice: t("cadence.daily.label") }),
      ),
    ),
  );
  await click(
    page.getByRole(...named("menuitemradio", t("cadence.weekly.repeat"))),
  );
}

function field(row: Locator): Locator {
  return row.getByRole(...named("textbox", t("taskWords.task")));
}

test.describe("adding a recurring task on Home", () => {
  test("adds a weekly task to the default passage", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire(HOUSE);
    await testData.task(grimoire, CALL, "weekly");
    const { tasks } = await startingPassages(account.id, grimoire.id);
    await logIn(page, account);
    const row = await addDialog(page);
    await expect(field(row)).toBeFocused();
    await repeatWeekly(page, row);
    await fill(field(row), CLEAN);
    await click(row.getByRole(...named("button", t("home.add"))));

    const weekly = card(page).getByRole(
      ...named("table", t("cadence.weekly.heading")),
    );
    const added = weekly.getByRole("row").filter({ hasText: CLEAN });
    await expect(added.getByRole(...named("link", HOUSE))).toBeVisible();
    const taskAdded = t("home.taskAdded", {
      text: CLEAN,
      grimoire: HOUSE,
      passage: STARTING_PASSAGE,
    });
    await expect(
      page.getByRole("status").filter({ hasText: taskAdded }),
    ).toHaveText(taskAdded);
    await expect(row).toBeHidden();
    await expect(
      card(page).getByRole(...named("button", t("home.addTask"))),
    ).toBeFocused();

    await open(page, grimoirePath(grimoire.id, tasks.id));
    const task = page.getByRole("listitem").filter({ hasText: CLEAN });
    await expect(
      task.getByRole(...named("img", t("cadence.weekly.repeats"))),
    ).toBeVisible();
  });
});
