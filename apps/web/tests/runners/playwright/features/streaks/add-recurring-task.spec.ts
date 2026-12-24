import { expect, type Locator, type Page } from "@playwright/test";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { named } from "../../../../shared/stable/named.ts";
import { startingPassages } from "../../../../shared/test-database/page-reads-test-kit.ts";
import { test } from "../../shared/fixtures.ts";
import { logIn } from "../../shared/log-in-test-kit.ts";
import { click, fill, open } from "../../shared/stable/playwright.ts";

const HOUSE = "House";
const CALL = "Call Mum";
const CLEAN = "Clean the bathroom";

function card(page: Page, cadence: Cadence): Locator {
  return page.getByRole(
    ...named("region", CADENCE_COPY.words(cadence).heading),
  );
}

async function addDialog(page: Page, cadence: Cadence): Promise<Locator> {
  const selected = card(page, cadence);
  await click(
    selected.getByRole(...named("button", HOME_COPY.addTask(cadence))),
  );
  return page.getByRole(...named("dialog", HOME_COPY.addTask(cadence)));
}

function field(row: Locator): Locator {
  return row.getByRole(...named("textbox", HOME_COPY.taskField));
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
    const row = await addDialog(page, "weekly");
    await expect(field(row)).toBeFocused();
    await fill(field(row), CLEAN);
    await click(row.getByRole(...named("button", HOME_COPY.add)));

    const house = card(page, "weekly")
      .getByRole("rowgroup")
      .filter({ has: page.getByRole(...named("link", HOUSE)) });
    await expect(house.getByRole(...named("rowheader", CLEAN))).toBeVisible();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: HOME_COPY.taskAdded(CLEAN, HOUSE, "Tasks") }),
    ).toHaveText(HOME_COPY.taskAdded(CLEAN, HOUSE, "Tasks"));
    await expect(row).toBeHidden();
    await expect(
      card(page, "weekly").getByRole(
        ...named("button", HOME_COPY.addTask("weekly")),
      ),
    ).toBeFocused();

    await open(page, grimoirePath(grimoire.id, tasks.id));
    const task = page.getByRole("listitem").filter({ hasText: CLEAN });
    await expect(
      task.getByRole(...named("img", CADENCE_COPY.repeats("weekly"))),
    ).toBeVisible();
  });
});
