import { expect, type Locator, type Page } from "@playwright/test";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import { pinGrimoire } from "@/server/features/grimoires/grimoire-pin-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, focus, open, press } from "../support/stable/playwright.ts";
import { startingPassages } from "../support/test-database/page-reads-test-kit.ts";

function pinned(page: Page): Locator {
  return page.getByRole(...named("region", GRIMOIRES_PAGE_COPY.pinned));
}

test.describe("use_case_pin_grimoires", () => {
  test("pins a grimoire, changes its passages and saves its arrangement", async ({
    account,
    page,
    testData,
  }) => {
    const orchard = await testData.quest("Orchard");
    await pinGrimoire(account.id, orchard.id, true);
    const garden = await testData.quest("Garden");
    await testData.task(garden, "Order seeds");
    const { ideas } = await startingPassages(account.id, garden.id);
    await writePassageContents(account.id, garden.id, ideas.id, {
      kind: "add",
      text: "Try raised beds",
    });
    await logIn(page, account, "/grimoires");
    await click(
      page.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.pin(garden.name)),
      ),
    );
    const card = pinned(page).getByRole(...named("region", garden.name));
    await expect(
      card.getByRole(...named("button", "Order seeds")),
    ).toBeVisible();
    await click(
      card.getByRole(...named("button", GRIMOIRES_PAGE_COPY.showing("Tasks"))),
    );
    const choice = page.getByRole(...named("menuitemcheckbox", ideas.name));
    await click(choice);
    await press(choice, "Escape");
    await expect(
      card.getByRole(...named("button", "Try raised beds")),
    ).toBeVisible();

    const handle = card.getByRole(
      ...named("button", REORDER_COPY.reorder(garden.name)),
    );
    await focus(handle);
    await press(handle, "ArrowUp");
    await expect(pinned(page).getByText(REORDER_COPY.reordered)).toBeAttached();
    await open(page, "/grimoires");
    await expect(pinned(page).getByRole("heading", { level: 3 })).toHaveText([
      garden.name,
      orchard.name,
    ]);
    await expect(
      card.getByRole(...named("button", "Try raised beds")),
    ).toBeVisible();

    await click(
      card.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.unpin(garden.name)),
      ),
    );
    const rowPin = page.getByRole(
      ...named("button", GRIMOIRE_OVERVIEW_COPY.pin(garden.name)),
    );
    await expect(rowPin).toBeFocused();
    await expect(card).toHaveCount(0);
  });
});
