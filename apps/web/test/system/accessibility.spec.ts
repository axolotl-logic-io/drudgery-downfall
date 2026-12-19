import { expect, type Locator, type Page } from "@playwright/test";
import { saveUserName } from "@/server/writes/accounts/users-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { Cadence } from "@/shared/domain/streaks/streaks.ts";
import { ACCOUNT_COPY } from "@/shared/presentation/copy/account.ts";
import { CREDITS_COPY } from "@/shared/presentation/copy/credits.ts";
import { EDITABLE_LIST_COPY } from "@/shared/presentation/copy/editable-list.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import {
  GRIMOIRE_COPY,
  GRIMOIRES_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/shared/presentation/copy/grimoires.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { LOGIN_COPY } from "@/shared/presentation/copy/login.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { PROFILE_COPY } from "@/shared/presentation/copy/profile.ts";
import { QUICK_ADD_COPY } from "@/shared/presentation/copy/quick-add.ts";
import { SETTINGS_COPY } from "@/shared/presentation/copy/settings.ts";
import { SIGNUP_COPY } from "@/shared/presentation/copy/signup.ts";
import { pageTitle, SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { THEMES } from "@/shared/presentation/themes/themes.ts";
import { turnOverCard } from "../support/parts/badlands/playwright.ts";
import { grimoirePanel } from "../support/parts/grimoire-panel/playwright.ts";
import { quickAdd } from "../support/parts/quick-add/playwright.ts";
import { sitePanel } from "../support/parts/site-panel/playwright.ts";
import { timerPreferences } from "../support/parts/timer-preferences/playwright.ts";
import { test } from "../support/playwright/accessibility-fixtures.ts";
import { scanAccessibility } from "../support/playwright/accessibility-scan.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import {
  click,
  fill,
  open,
  type PageReadiness,
  press,
  settled,
  whenHydrated,
} from "../support/stable/playwright.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { holdPageResponse } from "./hold-page-response.ts";

const PHONE_WIDTH = 320;
const VIEWPORTS: readonly { width: number; height: number }[] = [
  { width: 1280, height: 720 },
  { width: PHONE_WIDTH, height: 720 },
];
const SIGNUP_REQUEST = /\/signup(?:\?|$)/u;
const TASKS_SECTION = /^Tasks/u;
async function expectNoAccessibilityViolations(
  page: Page,
  state: string,
  readiness?: PageReadiness,
): Promise<void> {
  await test.step(`Audit: ${state}`, async () => {
    const problems = await scanAccessibility(page, readiness);
    expect.soft(problems, `${page.url()} — ${state}`).toStrictEqual([]);
  });
}

// Checks that what was open, such as a dialog that animates out or a side
// panel that slides out, has gone, once its motion has ended: checked before
// then, it is still there, and the check waits again.
async function expectClosed(page: Page, gone: Locator): Promise<void> {
  await settled(page);
  await expect(gone).toBeHidden();
}

async function openGrimoireForAudit(
  page: Page,
  account: User,
  testData: TestData,
  cadence?: Cadence,
): Promise<Grimoire> {
  const quest = await testData.quest("Garden");
  await testData.task(quest, "Order seeds", cadence);
  await logIn(page, account, `/grimoires/${quest.id}`);
  await expect(
    page.getByRole(...named("list", PASSAGES_COPY.kinds.task)),
  ).toBeVisible();
  await expect(
    page.getByRole(...named("heading", quest.name, { level: 1 })),
  ).toBeVisible();
  return quest;
}

test.describe("use_case_accessible_pages", () => {
  for (const theme of THEMES) {
    for (const viewport of VIEWPORTS) {
      test.describe(`${theme} at ${viewport.width} px`, () => {
        test.use({ viewport, theme });

        for (const [path, title] of [
          ["/login", LOGIN_COPY.title],
          ["/signup", SIGNUP_COPY.title],
        ] as const) {
          test(`${path} and its email error`, async ({ page }) => {
            await open(page, path);
            const email = page.getByRole(
              ...named("textbox", LOGIN_COPY.emailLabel),
            );
            await expect(email).toBeVisible();
            await expectNoAccessibilityViolations(page, "Email request", {
              title,
            });
            // The browser accepts this address. The site's validator requires
            // a domain suffix, so the form shows its own inline error.
            await fill(email, "reader@example");
            await click(page.getByRole(...named("button", LOGIN_COPY.send)));
            await expect(page.getByText(LOGIN_COPY.needsEmail)).toBeVisible();
            await expectNoAccessibilityViolations(page, "Invalid email");
          });
        }

        test("sign-in page while sign-up is loading", async ({ page }) => {
          const band = page.getByRole(
            ...named("region", SITE_COPY.breadcrumbs),
          );
          await holdPageResponse(
            page,
            SIGNUP_REQUEST,
            async ({ start: startNavigation }) => {
              await open(page, "/login");
              const signUp = page.getByRole(
                ...named("link", LOGIN_COPY.signUpLink),
              );
              await whenHydrated(signUp);
              await startNavigation(() => click(signUp, { state: "pending" }));
              await expect(page.getByText(LOGIN_COPY.intro)).toBeVisible();
              await expect(page.getByText(SIGNUP_COPY.intro)).toBeHidden();
              await expect(band).toHaveAttribute("aria-busy", "true");
              await expect(
                page.getByRole("banner").getByRole("status"),
              ).toHaveText(SITE_COPY.loading);
              await expectNoAccessibilityViolations(
                page,
                "Page change in progress",
                {
                  title: LOGIN_COPY.title,
                },
              );
            },
          );
          await expect(page.getByText(SIGNUP_COPY.intro)).toBeVisible();
          await expect(band).not.toHaveAttribute("aria-busy");
        });

        test("the Credits page", async ({ page }) => {
          await open(page, "/credits");
          await expect(
            page.getByRole(...named("heading", CREDITS_COPY.heading)),
          ).toBeVisible();
          await expectNoAccessibilityViolations(page, "Credits", {
            title: CREDITS_COPY.title,
          });
          await sitePanel.open(page);
          await expectNoAccessibilityViolations(page, "Site panel open");
        });

        test("the Home page", async ({ account, page, testData }) => {
          const quest = await testData.quest("Garden");
          await testData.task(quest, "Order seeds");
          await testData.task(quest, "Water plants", "daily");
          await logIn(page, account);
          await expect(
            page.getByRole(...named("heading", HOME_COPY.heading)),
          ).toBeVisible();
          await expectNoAccessibilityViolations(
            page,
            "Home with an open task",
            {
              title: HOME_COPY.title,
            },
          );
          await click(page.getByRole(...named("link", FIGHTS_COPY.badlands)));
          await expect(
            page.getByRole(
              ...named("heading", FIGHTS_COPY.badlands, { level: 1 }),
            ),
          ).toBeVisible();
          await expectNoAccessibilityViolations(
            page,
            "Badlands with no fight",
            {
              title: pageTitle(FIGHTS_COPY.badlands),
              destination: page.getByRole(
                ...named("list", FIGHTS_COPY.monstersLabel),
              ),
            },
          );
          await turnOverCard(page, "Skeleton");
          await expectNoAccessibilityViolations(
            page,
            "Badlands with a card turned over",
            {
              title: pageTitle(FIGHTS_COPY.badlands),
              destination: page.getByRole(
                ...named("list", FIGHTS_COPY.monstersLabel),
              ),
            },
          );
          await click(
            page.getByRole(
              ...named("button", FIGHTS_COPY.fightMonster("Skeleton")),
            ),
          );
          await expectNoAccessibilityViolations(
            page,
            "Badlands with a Badlands fight",
            {
              title: pageTitle(FIGHTS_COPY.badlands),
              destination: page.getByRole(
                ...named("link", FIGHTS_COPY.fightOnHome),
              ),
            },
          );
          await click(
            page.getByRole(...named("link", FIGHTS_COPY.fightOnHome)),
          );
          await expectNoAccessibilityViolations(
            page,
            "Home with a Fight card",
            {
              title: HOME_COPY.title,
              destination: page.getByRole(
                ...named("meter", "Skeleton’s hit points"),
              ),
            },
          );
          const panel = await sitePanel.open(page);
          await expectNoAccessibilityViolations(page, "Site panel open");
          const add = await quickAdd.open(page, panel);
          await expect(quickAdd.text(add)).toBeVisible();
          await expectNoAccessibilityViolations(page, "Quick Add");
          await click(quickAdd.submitButton(add));
          await expect(
            add.getByText(QUICK_ADD_COPY.problem("empty")),
          ).toBeVisible();
          await expectNoAccessibilityViolations(
            page,
            "Quick Add with empty text",
          );
        });

        test("the Quests page and New quest dialog", async ({
          account,
          page,
          testData,
        }) => {
          const quest = await testData.quest("Garden");
          await testData.task(quest, "Water the seedlings");
          await logIn(page, account, "/library");
          await expect(
            page.getByRole(...named("link", "Garden")),
          ).toBeVisible();
          await expectNoAccessibilityViolations(page, "Quests", {
            title: LIBRARY_COPY.title,
          });
          await click(
            page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open)),
          );
          const dialog = page.getByRole(
            ...named("dialog", NEW_GRIMOIRE_COPY.title),
          );
          await expect(dialog).toBeVisible();
          await expectNoAccessibilityViolations(page, "New quest dialog");
          await click(
            dialog.getByRole(...named("button", NEW_GRIMOIRE_COPY.next)),
          );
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
            " ",
          );
          await click(
            details.getByRole(...named("button", NEW_GRIMOIRE_COPY.start)),
          );
          await expect(
            details.getByText(GRIMOIRES_COPY.needsName),
          ).toBeVisible();
          await expectNoAccessibilityViolations(
            page,
            "New quest without a name",
          );
        });

        test("the quest Overview and its controls", async ({
          account,
          page,
          testData,
        }) => {
          await openGrimoireForAudit(page, account, testData);
          await expectNoAccessibilityViolations(page, "Quest Overview", {
            title: SITE_COPY.name,
          });

          const actions = page.getByRole(
            ...named("button", PASSAGES_COPY.actions("task")),
          );
          await click(actions);
          const menu = page.getByRole("menu");
          await expect(menu).toBeVisible();
          await expectNoAccessibilityViolations(page, "Task actions menu");
          await click(
            menu.getByRole(
              ...named("menuitem", PASSAGES_COPY.split("task").title),
            ),
          );
          const split = page.getByRole(
            ...named("dialog", PASSAGES_COPY.split("task").title),
          );
          await expect(split).toBeVisible();
          await expectNoAccessibilityViolations(page, "Split task dialog");
          await click(
            split.getByRole(
              ...named("button", PASSAGES_COPY.split("task").cancel),
            ),
          );
          await expectClosed(page, split);
        });

        test("task forms on the quest Overview", async ({
          account,
          page,
          testData,
        }) => {
          await openGrimoireForAudit(page, account, testData);
          const editTask = PASSAGES_COPY.editSpell("task");
          await click(
            page.getByRole(
              ...named(
                "button",
                EDITABLE_LIST_COPY.edit(editTask, "Order seeds"),
              ),
            ),
          );
          const editor = page.getByRole(...named("dialog", editTask));
          await expect(editor).toBeVisible();
          await expectNoAccessibilityViolations(page, "Task edit form", {
            title: SITE_COPY.name,
          });
          await click(editor.getByRole(...named("button", "Repeat: One-off")));
          const editCadence = page.getByRole("menu").filter({
            has: page.getByRole(...named("menuitemradio", "Repeat weekly")),
          });
          await expect(editCadence).toBeVisible();
          await expectNoAccessibilityViolations(
            page,
            "Task edit cadence picker",
          );
          await press(
            editCadence.getByRole(...named("menuitemradio", "One-off")),
            "Escape",
          );
          await expect(editCadence).toBeHidden();
          await fill(editor.getByRole("textbox"), "");
          await click(
            editor.getByRole(...named("button", PASSAGES_COPY.saveEdit)),
          );
          await expect(
            editor.getByText(PASSAGES_COPY.changeProblems["invalid-text"]),
          ).toBeVisible();
          await expectNoAccessibilityViolations(page, "Task edit error");
          await click(
            editor.getByRole(...named("button", PASSAGES_COPY.cancel)),
          );
          await expect(editor).toBeHidden();

          const addLabel = GRIMOIRE_OVERVIEW_COPY.addTo("task", "Tasks");
          await click(page.getByRole(...named("button", addLabel)));
          const add = page.getByRole(...named("dialog", addLabel));
          await expect(add).toBeVisible();
          await expectNoAccessibilityViolations(page, "Task add dialog");
          await click(
            add.getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.adder.add)),
          );
          await expect(
            add.getByText(PASSAGES_COPY.changeProblems["invalid-text"]),
          ).toBeVisible();
          await expectNoAccessibilityViolations(page, "Task add error");
          await click(add.getByRole(...named("button", PASSAGES_COPY.cancel)));
          await expect(add).toBeHidden();
        });

        test("the quest panel, Quest settings and Scroll settings", async ({
          account,
          page,
          testData,
        }) => {
          await openGrimoireForAudit(page, account, testData, "daily");
          await click(
            page.getByRole(...named("button", GRIMOIRE_COPY.settings)),
          );
          const rename = page.getByRole(
            ...named("dialog", GRIMOIRE_COPY.settings),
          );
          await expect(rename).toBeVisible();
          await expectNoAccessibilityViolations(page, "Quest title editor", {
            title: SITE_COPY.name,
          });
          await fill(
            rename.getByRole(...named("textbox", GRIMOIRE_COPY.titleLabel)),
            "",
          );
          await click(
            rename.getByRole(...named("button", GRIMOIRE_COPY.saveTitle)),
          );
          await expect(
            rename.getByText(GRIMOIRES_COPY.needsName),
          ).toBeVisible();
          await expectNoAccessibilityViolations(page, "Quest title error");
          await click(
            rename.getByRole(...named("button", GRIMOIRE_COPY.cancelTitle)),
          );
          await expectClosed(page, rename);

          await grimoirePanel.open(page);
          await expectNoAccessibilityViolations(page, "Quest panel");
          await grimoirePanel.close(page);
          await expect(
            page.getByRole(...named("region", TASKS_SECTION)),
          ).toBeVisible();

          await click(
            page
              .getByRole(...named("region", TASKS_SECTION))
              .getByRole(...named("link", TASKS_SECTION)),
          );
          await click(
            page.getByRole(...named("button", PASSAGES_COPY.settings)),
          );
          const settings = page.getByRole(
            ...named("dialog", PASSAGES_COPY.settings),
          );
          await expect(
            settings.getByRole(...named("form", PASSAGES_COPY.settings)),
          ).toBeVisible();
          await expectNoAccessibilityViolations(page, "Scroll settings", {
            destination: settings,
            title: SITE_COPY.name,
          });
        });

        test("the Timer", async ({ account, page }) => {
          await logIn(page, account, "/timer");
          const start = page.getByRole(...named("button", TIMER_COPY.start));
          await expect(start).toBeVisible();
          await expectNoAccessibilityViolations(page, "Timer setup", {
            title: TIMER_COPY.title,
          });
          await click(start);
          await expect(
            page.getByRole(...named("region", TIMER_COPY.displayLabel)),
          ).toBeVisible();
          await expectNoAccessibilityViolations(page, "Running timer", {
            title: TIMER_COPY.sharedTitle,
          });
          await timerPreferences.open(page);
          await expectNoAccessibilityViolations(page, "Timer preferences");
        });

        test("the Profile page and its name editor", async ({
          account,
          page,
        }) => {
          await saveUserName(account.id, "River");
          await logIn(page, account, "/profile");
          const rename = page.getByRole(
            ...named("button", ACCOUNT_COPY.rename),
          );
          await expect(rename).toBeVisible();
          await expectNoAccessibilityViolations(page, "Profile", {
            title: PROFILE_COPY.title,
          });
          await click(rename);
          const name = page.getByRole(
            ...named("textbox", ACCOUNT_COPY.nameLabel),
          );
          await expect(name).toBeVisible();
          await expectNoAccessibilityViolations(page, "Profile name editor");
          await fill(name, "{name}");
          await click(
            page.getByRole(...named("button", ACCOUNT_COPY.saveName)),
          );
          await expect(page.getByText(ACCOUNT_COPY.nameBraces)).toBeVisible();
          await expectNoAccessibilityViolations(page, "Profile name error");
        });

        test("the Settings page and sign-out confirmation", async ({
          account,
          page,
        }) => {
          await logIn(page, account, "/settings");
          const signOut = page.getByRole(
            ...named("button", ACCOUNT_COPY.signOutEverywhere),
          );
          await expect(signOut).toBeVisible();
          await expectNoAccessibilityViolations(page, "Settings", {
            title: SETTINGS_COPY.title,
          });
          await click(signOut);
          await expect(
            page.getByRole(
              ...named("alertdialog", ACCOUNT_COPY.signOutEverywhereTitle),
            ),
          ).toBeVisible();
          await expectNoAccessibilityViolations(
            page,
            "Sign out everywhere confirmation",
          );
        });
      });
    }
  }
});
