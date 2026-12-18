import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { sharedTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import { sitePanel } from "../support/parts/site-panel/playwright.ts";
import { named } from "../support/stable/named.ts";
// The browser's Back and Forward buttons across the signed-in site, which
// only the built site's App Router can show: its router cache, its
// redirects after a Server Action, the header slot, and choices kept in the
// address. Each test is grouped under the use case whose pages it goes back
// through.

import { expect, type Page } from "@playwright/test";
import { HTTP_STATUS } from "@/shared/domain/http-status.ts";
import { ACCOUNT_COPY } from "@/shared/presentation/copy/account.ts";
import { CREDITS_COPY } from "@/shared/presentation/copy/credits.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/shared/presentation/copy/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/shared/presentation/copy/grimoire-status.ts";
import {
  GRIMOIRE_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/shared/presentation/copy/grimoires.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { LOGIN_COPY } from "@/shared/presentation/copy/login.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";
import { SEARCH_COPY } from "@/shared/presentation/copy/search.ts";
import { addMember } from "../support/grimoires/grimoire-members-test-kit.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import {
  click,
  fill,
  open as openPage,
  revisit,
  select,
  settled,
} from "../support/stable/playwright.ts";
import { testData as dataOf } from "../support/test-database/data-test-kit.ts";

// Tab names, which end in their counts, and addresses the tests wait for.
const GARD_SEARCH = /[?&]q=Gard(?:&|$)/u;
const GRIMOIRE_PAGE = /\/grimoires\/[^/?]+$/u;
const SIGN_IN_PAGE = /\/login/u;

// The trail band's heading, which names the page.
function trailHeading(page: Page): ReturnType<Page["getByRole"]> {
  return page
    .getByRole(...named("region", SITE_COPY.breadcrumbs))
    .getByRole("heading", { level: 1 });
}

// Checks the trail band names the page heading, under the parents given.
async function expectTrail(
  page: Page,
  heading: string,
  parents: readonly string[],
): Promise<void> {
  await expect(trailHeading(page)).toHaveText(heading);
  const links = page
    .getByRole(...named("navigation", SITE_COPY.breadcrumbs))
    .getByRole("link");
  await expect(links).toHaveText([...parents]);
}

// The quest rows in the finder.
function listedGrimoires(page: Page): ReturnType<Page["getByRole"]> {
  return page.getByRole(...named("region", LIBRARY_COPY.all));
}

// Opens the quest from the Library.
async function openFromGrimoires(page: Page, name: string): Promise<void> {
  await click(page.getByRole(...named("link", LIBRARY_COPY.name)));
  await click(listedGrimoires(page).getByRole(...named("link", name)));
  await expectTrail(page, name, [HOME_COPY.headerLink, LIBRARY_COPY.name]);
}

test.describe("use_case_open_grimoire", () => {
  test("choosing Back and Forward keep the trail band in step with the page", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page, testData }) => {
    const quest = await testData.quest("Garden");
    await testData.task(quest, "Order seeds");
    await logIn(page, account);
    const settings = page
      .getByRole("banner")
      .getByRole(...named("button", GRIMOIRE_COPY.settings));

    await test.step("going forward through the site", async () => {
      await click(page.getByRole(...named("link", LIBRARY_COPY.name)));
      await expectTrail(page, LIBRARY_COPY.name, [HOME_COPY.headerLink]);
      const garden = listedGrimoires(page).getByRole(
        ...named("link", "Garden"),
      );
      await settled(page, { destination: garden, title: LIBRARY_COPY.title });
      await click(garden);
      await expectTrail(page, "Garden", [
        HOME_COPY.headerLink,
        LIBRARY_COPY.name,
      ]);
      await expect(settings).toBeVisible();
      await click(page.getByRole(...named("link", HOME_COPY.headerLink)));
      await expectTrail(page, HOME_COPY.heading, []);
      await expect(settings).toHaveCount(0);
    });

    await test.step("Back walks the trail band back", async () => {
      await revisit(page, "back");
      await expectTrail(page, "Garden", [
        HOME_COPY.headerLink,
        LIBRARY_COPY.name,
      ]);
      await expect(settings).toBeVisible();
      await revisit(page, "back");
      await expectTrail(page, LIBRARY_COPY.name, [HOME_COPY.headerLink]);
      await expect(settings).toHaveCount(0);
    });

    await test.step("Forward walks it forward again", async () => {
      await revisit(page, "forward");
      await expectTrail(page, "Garden", [
        HOME_COPY.headerLink,
        LIBRARY_COPY.name,
      ]);
      await expect(settings).toBeVisible();
      await revisit(page, "forward");
      await expectTrail(page, HOME_COPY.heading, []);
    });

    await expect(page).toHaveURL("/");
  });
});

test.describe("use_case_find_grimoire", () => {
  test("going Back from a found quest brings the search back, and typing added no steps to Back", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page, testData }) => {
    const quest = await testData.quest("Garden");
    await logIn(page, account);
    await click(page.getByRole(...named("link", LIBRARY_COPY.name)));
    const search = page.getByRole(...named("searchbox", LIBRARY_COPY.search));
    await search.pressSequentially("Gard");
    await expect(page).toHaveURL(GARD_SEARCH);

    await click(page.getByRole(...named("link", quest.name)));
    await expectTrail(page, quest.name, [
      HOME_COPY.headerLink,
      LIBRARY_COPY.name,
    ]);
    await revisit(page, "back");

    await expect(page).toHaveURL(GARD_SEARCH);
    await expect(search).toHaveValue("Gard");
    const found = page.getByRole(...named("link", quest.name));
    await expect(found).toBeVisible();
    await click(page.getByRole(...named("button", SEARCH_COPY.clear)));
    await expect(listedGrimoires(page)).toBeVisible();
    await expect(page).toHaveURL("/library");

    await revisit(page, "back");
    await expectTrail(page, HOME_COPY.heading, []);
  });
});

test.describe("use_case_view_library", () => {
  test("the Library lists a grimoire with no open tasks and starts with Life pinned", async ({
    account,
    page,
    testData,
  }) => {
    const quest = await testData.quest("Garden");
    await logIn(page, account, "/library");

    await expect(
      listedGrimoires(page).getByRole(...named("link", quest.name)),
    ).toBeVisible();
    await expect(
      page
        .getByRole(...named("region", LIBRARY_COPY.pinned))
        .getByRole(...named("link", "Life")),
    ).toBeVisible();
    await expect(
      page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open)),
    ).toBeVisible();
  });
});

test.describe("use_case_remove_grimoire_member", () => {
  test("going Back to a quest the member left shows it as missing", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, otherAccount, page }) => {
    const quest = await dataOf(otherAccount).quest("Shared garden");
    await addMember(otherAccount, quest.id, account);
    await logIn(page, account);
    await click(page.getByRole(...named("link", LIBRARY_COPY.name)));
    await click(listedGrimoires(page).getByRole(...named("link", quest.name)));
    await expectTrail(page, quest.name, [
      HOME_COPY.headerLink,
      LIBRARY_COPY.name,
    ]);
    await openPage(page, `/grimoires/${quest.id}?section=members`);
    const leave = page.getByRole(
      ...named("button", GRIMOIRE_MEMBERS_COPY.leave),
    );
    await click(leave);
    const question = page.getByRole(
      ...named("alertdialog", GRIMOIRE_MEMBERS_COPY.leave),
    );
    await click(
      question.getByRole(...named("button", GRIMOIRE_MEMBERS_COPY.leaveCancel)),
    );
    await expect(question).toBeHidden();
    await expect(leave).toBeFocused();
    await click(leave);
    await click(
      question.getByRole(
        ...named("button", GRIMOIRE_MEMBERS_COPY.leaveConfirmButton),
      ),
    );
    await expect(page).toHaveURL("/");

    await revisit(page, "back");

    await expect(page).toHaveURL(`/grimoires/${quest.id}`);
    await expect(
      page.getByRole(...named("heading", PROBLEMS_COPY.notFoundHeading)),
    ).toBeVisible();
    await expect(page.getByRole(...named("heading", quest.name))).toHaveCount(
      0,
    );
  });
});

test.describe("use_case_timer_return_to_setup", () => {
  test("going Back from a timer offers its lengths, and Forward returns to the same timer", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page }) => {
    await logIn(page, account, "/timer/setup");
    const work = page.getByRole(...named("combobox", TIMER_COPY.workLabel));
    const rest = page.getByRole(...named("combobox", TIMER_COPY.breakLabel));
    await select(work, { label: "25 minutes" });
    await select(rest, { label: "15 minutes" });
    await click(page.getByRole(...named("button", TIMER_COPY.start)));
    const timerUrl = sharedTimerPath(account.id);
    await expect(page).toHaveURL(timerUrl);

    await revisit(page, "back");

    await expect(page).toHaveURL("/timer/setup");
    await expect(work).toHaveValue("25 minutes");
    await expect(rest).toHaveValue("15 minutes");

    await revisit(page, "forward");
    await expect(page).toHaveURL(timerUrl);
  });
});

test.describe("use_case_sign_out", () => {
  test("going Back after signing out shows nothing of the account", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page, testData }) => {
    const quest = await testData.quest("Private garden");
    await logIn(page, account);
    await openPage(page, `/grimoires/${quest.id}`);
    await expectTrail(page, quest.name, [
      HOME_COPY.headerLink,
      LIBRARY_COPY.name,
    ]);
    await openPage(page, "/settings#security");
    const signOut = page.getByRole(...named("button", ACCOUNT_COPY.signOut));
    await click(signOut);
    await expect(page).toHaveURL(SIGN_IN_PAGE);

    // Each Back lands before the next: Settings, signed out, sends the
    // browser on to sign in.
    await revisit(page, "back");
    await expect(page).toHaveURL(SIGN_IN_PAGE);
    await settled(page, {
      title: LOGIN_COPY.title,
      destination: page.getByRole(...named("button", LOGIN_COPY.send)),
    });
    await revisit(page, "back");

    await expect(page.getByText(quest.name)).toHaveCount(0);
    await expect(page).toHaveURL(SIGN_IN_PAGE);
  });
});

test.describe("use_case_new_grimoire", () => {
  test("going Back from a new quest returns to Quests with it listed once and the dialog closed", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page }) => {
    await logIn(page, account);
    await click(page.getByRole(...named("link", LIBRARY_COPY.name)));
    const open = page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open));
    await click(open);
    const dialog = page.getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title));
    await click(dialog.getByRole(...named("button", NEW_GRIMOIRE_COPY.next)));
    const details = page.getByRole(
      ...named(
        "dialog",
        NEW_GRIMOIRE_COPY.detailsTitle(
          NEW_GRIMOIRE_COPY.templates.starter.name,
        ),
      ),
    );
    await fill(
      details.getByRole(...named("textbox", NEW_GRIMOIRE_COPY.nameLabel)),
      "Pottery",
    );
    await click(details.getByRole(...named("button", NEW_GRIMOIRE_COPY.start)));
    await expect(page).toHaveURL(GRIMOIRE_PAGE);
    await expectTrail(page, "Pottery", [
      HOME_COPY.headerLink,
      LIBRARY_COPY.name,
    ]);

    await revisit(page, "back");

    await expect(page).toHaveURL("/library");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Pottery")),
    ).toHaveCount(1);
  });
});

test.describe("use_case_rename_grimoire", () => {
  test("going Back to Quests after renaming a quest lists it by its new name", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page, testData }) => {
    const quest = await testData.quest("Garden");
    await testData.task(quest, "Order seeds");
    await logIn(page, account);
    await openFromGrimoires(page, "Garden");
    const settings = page
      .getByRole("banner")
      .getByRole(...named("button", GRIMOIRE_COPY.settings));
    await click(settings);
    await fill(
      page.getByRole(...named("textbox", GRIMOIRE_COPY.titleLabel)),
      "Vegetable garden",
    );
    await click(page.getByRole(...named("button", GRIMOIRE_COPY.saveTitle)));
    await expect(trailHeading(page)).toHaveText("Vegetable garden");

    await revisit(page, "back");

    await expect(page).toHaveURL("/library");
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Vegetable garden")),
    ).toBeVisible();
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Garden")),
    ).toHaveCount(0);
  });
});

test.describe("use_case_delete_grimoire", () => {
  test("a deleted quest stays in All Quests and opens with its scrolls and Restore", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page, testData }) => {
    const quest = await testData.quest("Garden");
    await testData.task(quest, "Order seeds");
    await logIn(page, account);
    await openFromGrimoires(page, "Garden");
    const overview = `/grimoires/${quest.id}`;
    await click(page.getByRole(...named("button", GRIMOIRE_COPY.settings)));
    const settings = page.getByRole(...named("dialog", GRIMOIRE_COPY.settings));
    await click(
      settings.getByRole(...named("button", GRIMOIRE_STATUS_COPY.delete)),
    );
    const restore = page.getByRole(
      ...named("button", GRIMOIRE_STATUS_COPY.restore),
    );
    await expect(settings).toBeHidden();
    await expect(page).toHaveURL(overview);
    await expect(restore).toBeVisible();

    await revisit(page, "back");

    await expect(page).toHaveURL("/library");
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Garden")),
    ).toHaveCount(0);
    await click(page.getByRole(...named("button", LIBRARY_COPY.showDeleted)));
    const garden = listedGrimoires(page).getByRole(
      ...named("link", quest.name),
    );
    const row = listedGrimoires(page)
      .getByRole("row")
      .filter({ hasText: quest.name });
    await expect(row).toContainText(GRIMOIRE_STATUS_COPY.labels.deleted);
    await click(garden);
    await expect(page).toHaveURL(overview);

    const tasks = PASSAGES_COPY.kinds.task;
    await click(
      page
        .getByRole(...named("region", tasks))
        .getByRole(...named("link", tasks)),
    );
    await expect(page.getByText("Order seeds", { exact: true })).toBeVisible();
    await click(
      page
        .getByRole(...named("navigation", SITE_COPY.breadcrumbs))
        .getByRole(...named("link", quest.name)),
    );

    await click(restore);
    await expect(restore).toHaveCount(0);
    await expect(
      page.getByRole(...named("button", GRIMOIRE_COPY.settings)),
    ).toBeFocused();
    await expect(page).toHaveURL(overview);
    await expect(page.getByText("Order seeds", { exact: true })).toBeVisible();

    await openPage(page, "/library");
    await expect(garden).toBeVisible();
  });
});

test.describe("use_case_open_missing_page", () => {
  test("going Back from a missing quest brings Quests back whole", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page, testData }) => {
    const quest = await testData.quest("Garden");
    await testData.task(quest, "Order seeds");
    await logIn(page, account);
    await click(page.getByRole(...named("link", LIBRARY_COPY.name)));
    await expectTrail(page, LIBRARY_COPY.name, [HOME_COPY.headerLink]);
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Garden")),
    ).toBeVisible();
    const response = await openPage(page, "/grimoires/no-such-quest");
    expect(response?.status()).toBe(HTTP_STATUS.ok);
    await expect(
      page.getByRole(...named("heading", PROBLEMS_COPY.notFoundHeading)),
    ).toBeVisible();

    await revisit(page, "back");

    await expectTrail(page, LIBRARY_COPY.name, [HOME_COPY.headerLink]);
    await expect(
      page.getByRole(...named("heading", PROBLEMS_COPY.notFoundHeading)),
    ).toHaveCount(0);
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Garden")),
    ).toBeVisible();
  });
});

test.describe("use_case_see_icon_credit", () => {
  test("going Back from Credits brings Home's header back with the page", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page }) => {
    await logIn(page, account);
    await sitePanel.open(page);
    await click(page.getByRole(...named("link", CREDITS_COPY.panelLink)));
    await expect(page).toHaveURL("/credits");
    const credits = page.getByRole(
      ...named("heading", CREDITS_COPY.heading, { level: 1 }),
    );
    await expect(credits).toBeVisible();

    await revisit(page, "back");

    await expectTrail(page, HOME_COPY.heading, []);
    await expect(credits).toHaveCount(0);
    await revisit(page, "forward");
    await expect(credits).toBeVisible();
    await expect(trailHeading(page)).toHaveCount(0);
  });
});
