import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
// A Server Action or navigation can finish while the user is still on the
// current page. Hold the response to check what they see while they wait.

import { expect, type Page } from "@playwright/test";
import { STARTING_TASKS_NAME } from "@/shared/domain/passages/passage.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import {
  GRIMOIRES_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/shared/presentation/copy/grimoires.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { sharedTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import {
  check,
  click,
  fill,
  press,
  revisit,
  whenHydrated,
} from "../support/stable/playwright.ts";
import { holdServerAction } from "./hold-page-response.ts";

const STARTED_GRIMOIRE =
  /\/grimoires\/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/u;

// The trail band's heading, which names the page.
function trailHeading(page: Page): ReturnType<Page["getByRole"]> {
  return page
    .getByRole(...named("region", SITE_COPY.breadcrumbs))
    .getByRole("heading", { level: 1 });
}

// Opens New quest on Quests and fills in the name.
async function fillNewGrimoire(
  page: Page,
  name: string,
  template: string = NEW_GRIMOIRE_COPY.templates.starter.name,
): Promise<ReturnType<Page["getByRole"]>> {
  const open = page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open));
  await click(open);
  const choose = page.getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title));
  await check(choose.getByRole(...named("radio", template)));
  await click(choose.getByRole(...named("button", NEW_GRIMOIRE_COPY.next)));
  const details = page.getByRole(
    ...named("dialog", NEW_GRIMOIRE_COPY.detailsTitle(template)),
  );
  await fill(
    details.getByRole(...named("textbox", NEW_GRIMOIRE_COPY.nameLabel)),
    name,
  );
  return details;
}

test.describe("use_case_new_grimoire", () => {
  test("the Quests page stays visible until the new quest is ready", {
    tag: "@webkit",
  }, async ({ account, page }) => {
    await logIn(page, account);
    await click(page.getByRole(...named("link", LIBRARY_COPY.name)));
    const dialog = await fillNewGrimoire(page, "Pottery");
    await holdServerAction(page, async ({ requested, answer }) => {
      await click(
        dialog.getByRole(...named("button", NEW_GRIMOIRE_COPY.start)),
        {
          state: "pending",
        },
      );
      await expect(dialog).toHaveCount(0);
      await expect(trailHeading(page)).toHaveText(LIBRARY_COPY.name);
      expect(new URL((await requested).url()).pathname).toBe("/library");
      answer("continue");
    });

    await expect(page).toHaveURL(STARTED_GRIMOIRE);
    await expect(trailHeading(page)).toHaveText("Pottery");
    await expect(
      page.getByRole(
        ...named(
          "button",
          GRIMOIRE_OVERVIEW_COPY.addTo("task", STARTING_TASKS_NAME),
        ),
      ),
    ).toBeVisible();
    await revisit(page, "back");
    await expect(page).toHaveURL("/library");
    await expect(trailHeading(page)).toHaveText(LIBRARY_COPY.name);
  });

  test("a refused start reopens the dialog with the draft and explains why", {
    tag: ["@feedback-recovery", "@webkit"],
  }, async ({ account, page }) => {
    await logIn(page, account);
    await page.evaluate((): void => {
      const submission = crypto.randomUUID();
      Object.defineProperty(crypto, "randomUUID", { value: () => submission });
    });
    await click(page.getByRole(...named("link", LIBRARY_COPY.name)));
    const first = await fillNewGrimoire(page, "Ceramics");
    await click(first.getByRole(...named("button", NEW_GRIMOIRE_COPY.start)));
    await expect(trailHeading(page)).toHaveText("Ceramics");
    await revisit(page, "back");
    await expect(page).toHaveURL("/library");
    const dialog = await fillNewGrimoire(
      page,
      "Pottery",
      NEW_GRIMOIRE_COPY.templates.blank.name,
    );
    await fill(
      dialog.getByRole(...named("textbox", GRIMOIRES_COPY.motivationLabel)),
      "To make a bowl",
    );
    await holdServerAction(page, async ({ requested, answer }) => {
      await click(
        dialog.getByRole(...named("button", NEW_GRIMOIRE_COPY.start)),
        {
          state: "pending",
        },
      );
      await expect(trailHeading(page)).toHaveText(LIBRARY_COPY.name);
      await requested;
      answer("continue");
    });

    await expect(page).toHaveURL("/library");
    await expect(dialog.getByRole("alert")).toHaveText(
      NEW_GRIMOIRE_COPY.failed,
    );
    await expect(
      dialog.getByRole(...named("textbox", NEW_GRIMOIRE_COPY.nameLabel)),
    ).toHaveValue("Pottery");
    await expect(
      dialog.getByRole(...named("textbox", GRIMOIRES_COPY.motivationLabel)),
    ).toHaveValue("To make a bowl");
    await expect(
      dialog.getByRole(...named("button", NEW_GRIMOIRE_COPY.close)),
    ).toBeFocused();
    await press(page, "Escape");
    await expect(
      page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open)),
    ).toBeFocused();
    await expect(trailHeading(page)).toHaveText(LIBRARY_COPY.name);
    await revisit(page, "back");
    await expect(page).toHaveURL("/");
  });
});

test.describe("use_case_timer_start", () => {
  test("the Timer setup stays visible until the running timer is ready", {
    tag: "@webkit",
  }, async ({ account, page }) => {
    await logIn(page, account);
    await click(page.getByRole(...named("link", TIMER_COPY.panelLink)));
    const start = page.getByRole(...named("button", TIMER_COPY.start));
    await whenHydrated(start);

    await holdServerAction(page, async ({ requested, answer }) => {
      await click(start, { state: "pending" });
      expect(new URL((await requested).url()).pathname).toBe("/timer");
      await expect(start).toBeVisible();
      await expect(
        page.getByRole(...named("region", TIMER_COPY.displayLabel)),
      ).toBeHidden();
      answer("continue");
    });

    await expect(page).toHaveURL(sharedTimerPath(account.id));
    await expect(
      page.getByRole(...named("region", TIMER_COPY.displayLabel)),
    ).toBeVisible();
  });
});
