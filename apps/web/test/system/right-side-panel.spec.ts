import { expect, type Locator, type Page } from "@playwright/test";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import {
  essayExportPath,
  essayPath,
  paragraphPath,
} from "@/shared/presentation/essays/paragraph.ts";
import { sharedTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import { test } from "../support/playwright/fixtures.ts";
import { addSession } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, open, tap } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";

interface PanelLabels {
  readonly openLabel: string;
  readonly title: string;
  readonly closeLabel: string;
}

const TIMER_PANEL: PanelLabels = {
  openLabel: TIMER_COPY.openPanel,
  title: TIMER_COPY.panelLabel,
  closeLabel: TIMER_COPY.closePanel,
};
const TIMER_PREFERENCES: PanelLabels = {
  openLabel: TIMER_COPY.preferences,
  title: TIMER_COPY.preferences,
  closeLabel: TIMER_COPY.closePreferences,
};
const GRIMOIRE_PANEL: PanelLabels = {
  openLabel: GRIMOIRE_OVERVIEW_COPY.panel.expand,
  title: GRIMOIRE_OVERVIEW_COPY.panel.label,
  closeLabel: GRIMOIRE_OVERVIEW_COPY.panel.collapse,
};

const SCHEDULE_LINK = "/timer/50/10/0";
const FOCUS_LINK = `${SCHEDULE_LINK}?mode=focus`;
const MISSING_GRIMOIRE = "/grimoires/00000000-0000-4000-8000-000000000001";
interface PanelPage {
  readonly path: string;
  readonly panel: PanelLabels;
}

const PUBLIC_PAGES: readonly PanelPage[] = [
  { path: "/login", panel: TIMER_PANEL },
  { path: "/login/link", panel: TIMER_PANEL },
  { path: "/signup", panel: TIMER_PANEL },
  { path: "/credits", panel: TIMER_PANEL },
  { path: "/timer", panel: TIMER_PANEL },
  { path: "/timer/setup", panel: TIMER_PANEL },
  { path: "/timer/invalid", panel: TIMER_PANEL },
  { path: "/timer/50/0/0", panel: TIMER_PANEL },
  { path: "/timer/user/invalid", panel: TIMER_PANEL },
  { path: SCHEDULE_LINK, panel: TIMER_PREFERENCES },
  { path: FOCUS_LINK, panel: TIMER_PANEL },
];
const ACCOUNT_PAGES: readonly PanelPage[] = [
  { path: "/", panel: TIMER_PANEL },
  { path: "/library", panel: TIMER_PANEL },
  { path: "/badlands", panel: TIMER_PANEL },
  { path: "/profile", panel: TIMER_PANEL },
  { path: "/settings", panel: TIMER_PANEL },
  { path: "/timer/setup", panel: TIMER_PANEL },
  { path: MISSING_GRIMOIRE, panel: TIMER_PANEL },
  { path: "/missing-page", panel: TIMER_PANEL },
  { path: SCHEDULE_LINK, panel: TIMER_PREFERENCES },
  { path: FOCUS_LINK, panel: TIMER_PANEL },
];
interface PanelViewport {
  readonly name: string;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly touch: boolean;
  readonly activate: (locator: Locator) => Promise<void>;
}

const VIEWPORTS: readonly PanelViewport[] = [
  {
    name: "desktop",
    viewport: { width: 1280, height: 720 },
    touch: false,
    activate: click,
  },
  {
    name: "phone",
    viewport: { width: 320, height: 568 },
    touch: true,
    activate: tap,
  },
];

async function exercisePanel(
  page: Page,
  path: string,
  { openLabel, title, closeLabel }: PanelLabels,
  { activate, touch }: PanelViewport,
): Promise<Locator> {
  await open(page, path);
  await expect(page).toHaveURL(path);
  const trigger = page.getByRole(...named("button", openLabel));
  const panel = page.getByRole(...named("dialog", title));
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await activate(trigger);
  await expect(panel).toBeVisible();
  const close = panel.getByRole(...named("button", closeLabel));
  await expect(close).toHaveAttribute("aria-expanded", "true");
  expect(await panel.evaluate((dialog) => dialog.matches(":modal"))).toBe(
    touch,
  );
  await activate(close);
  await expect(panel).toBeHidden();
  return trigger;
}

test.describe("use_case_current_timer", () => {
  for (const screen of VIEWPORTS) {
    const { name, viewport, touch } = screen;

    test.describe(`${name} viewport`, () => {
      test.use({ viewport, hasTouch: touch });

      for (const { path, panel } of PUBLIC_PAGES) {
        test(`the right panel opens and closes signed out on ${path}`, {
          tag: "@webkit",
        }, async ({ page }) => {
          const trigger = await exercisePanel(page, path, panel, screen);
          await expect(trigger).toHaveAttribute("aria-expanded", "false");
        });
      }

      for (const { path, panel } of ACCOUNT_PAGES) {
        test(`the right panel opens and closes signed in on ${path}`, {
          tag: "@webkit",
        }, async ({ account, page }) => {
          await addSession(page, account);
          const trigger = await exercisePanel(page, path, panel, screen);
          await expect(trigger).toHaveAttribute("aria-expanded", "false");
        });
      }

      test("the right panel opens and closes on a shared Timer URL while signed out", {
        tag: "@webkit",
      }, async ({ account, page }) => {
        const trigger = await exercisePanel(
          page,
          sharedTimerPath(account.id),
          TIMER_PREFERENCES,
          screen,
        );
        await expect(trigger).toHaveAttribute("aria-expanded", "false");
      });

      test("the right panel opens and closes before and after starting an account timer", {
        tag: "@webkit",
      }, async ({ account, page }) => {
        await addSession(page, account);
        const setup = await exercisePanel(
          page,
          "/timer",
          TIMER_PREFERENCES,
          screen,
        );
        await expect(setup).toHaveAttribute("aria-expanded", "false");

        await screen.activate(
          page
            .getByRole("main")
            .getByRole(...named("button", TIMER_COPY.start)),
        );
        await expect(page.getByRole("main").getByRole("timer")).toBeVisible();
        await expect(page).toHaveURL(sharedTimerPath(account.id));

        const shared = await exercisePanel(
          page,
          sharedTimerPath(account.id),
          TIMER_PREFERENCES,
          screen,
        );
        await expect(shared).toHaveAttribute("aria-expanded", "false");
      });
    });
  }
});

test.describe("use_case_timer_grimoire_panel", () => {
  for (const screen of VIEWPORTS) {
    const { name, viewport, touch } = screen;

    test.describe(`${name} viewport`, () => {
      test.use({ viewport, hasTouch: touch });

      test("the right panel opens and closes on quest and Essay pages", {
        tag: "@webkit",
      }, async ({ account, page, testData }) => {
        const quest = await testData.quest("Garden");
        const [scroll] = await readPassages(account.id, quest.id);
        requireTestCondition(scroll !== undefined, "Quest has no Scroll");
        const essay = await savePassage(account.id, quest.id, {
          type: "essay",
          name: "Garden notes",
        });
        requireTestCondition(
          typeof essay === "object" && "id" in essay,
          "Essay not created",
        );
        const address = { questId: quest.id, essayId: essay.id };
        const overview = `/grimoires/${quest.id}`;

        await addSession(page, account);
        await exercisePanel(page, overview, GRIMOIRE_PANEL, screen);
        await exercisePanel(
          page,
          `${overview}?section=members`,
          GRIMOIRE_PANEL,
          screen,
        );
        await exercisePanel(
          page,
          `${overview}?section=${scroll.id}`,
          GRIMOIRE_PANEL,
          screen,
        );
        await exercisePanel(page, essayPath(address), GRIMOIRE_PANEL, screen);
        await exercisePanel(
          page,
          paragraphPath(address, {}),
          GRIMOIRE_PANEL,
          screen,
        );
        const trigger = await exercisePanel(
          page,
          essayExportPath(address),
          GRIMOIRE_PANEL,
          screen,
        );
        await expect(trigger).toHaveAttribute("aria-expanded", "false");
      });
    });
  }
});
