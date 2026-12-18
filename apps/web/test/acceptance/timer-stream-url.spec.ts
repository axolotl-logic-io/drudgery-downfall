import { expect, type Page } from "@playwright/test";
import { sharedTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import { THEME_COPY } from "@/shared/presentation/copy/theme.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { sitePanel } from "../support/parts/site-panel/playwright.ts";
import { timerPreferences } from "../support/parts/timer-preferences/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { addSession, logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, open, press, select } from "../support/stable/playwright.ts";

const PHONE_WIDTH = 320;
const PHONE_HEIGHT = 568;
const DEFAULT_WORK_MINUTES = 50;
const DEFAULT_BREAK_MINUTES = 10;
const NEW_BREAK_MINUTES = 5;
const COPIED_TIMER_URL = "copied-timer-url";

async function captureClipboard(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (value: string): Promise<void> => {
          sessionStorage.setItem(key, value);
          return Promise.resolve();
        },
      },
    });
  }, COPIED_TIMER_URL);
}

async function expectCopiedTimer(page: Page, path: string): Promise<void> {
  const preferences = page.getByRole(
    ...named("dialog", TIMER_COPY.preferences),
  );
  await click(preferences.getByRole(...named("button", TIMER_COPY.copyLink)));
  await expect(
    page.getByText(TIMER_COPY.copied, { exact: true }),
  ).toBeVisible();
  const copied = await page.evaluate(
    (key) => sessionStorage.getItem(key),
    COPIED_TIMER_URL,
  );
  expect(copied).toBe(new URL(path, page.url()).href);
}

test.describe("use_case_timer_stream_url", () => {
  test("the Timer page opens the current timer and its Stream URL follows it while signed out", {
    tag: ["@navigation-context", "@webkit"],
  }, async ({ account, page, newDevice }) => {
    const ownPath = sharedTimerPath(account.id);
    const path = `${ownPath}?theme=soot-brass`;
    await captureClipboard(page);
    const visitor = await (await newDevice()).newPage();
    await open(visitor, path);
    const shared = visitor.getByRole("main");
    await expect(shared.getByText(TIMER_COPY.sharedWaiting)).toBeVisible();

    await page.setViewportSize({ width: PHONE_WIDTH, height: PHONE_HEIGHT });
    await logIn(page, account, "/timer/setup");
    await click(page.getByRole(...named("button", TIMER_COPY.start)));
    const ownCountdown = page.getByRole("main").getByRole("timer");
    await expect(page).toHaveURL(ownPath);
    await expect(ownCountdown).toBeVisible();

    await open(page, "/");
    const places = await sitePanel.open(page);
    await click(places.getByRole(...named("link", TIMER_COPY.panelLink)));
    await expect(page).toHaveURL(ownPath);
    await expect(ownCountdown).toBeVisible();
    await expect(
      page.getByRole(...named("button", TIMER_COPY.makeStreamUrl)),
    ).toBeHidden();

    const preferences = await timerPreferences.open(page);
    await expectCopiedTimer(page, ownPath);
    const opener = preferences.getByRole(
      ...named("button", TIMER_COPY.makeStreamUrl),
    );
    await click(opener);
    const generator = page.getByRole(
      ...named("dialog", TIMER_COPY.makeStreamUrl),
    );
    await select(
      generator.getByRole(...named("combobox", TIMER_COPY.streamTheme)),
      { label: THEME_COPY.themes["soot-brass"] },
    );
    await expect(
      generator.getByRole(...named("textbox", TIMER_COPY.streamUrl)),
    ).toHaveValue(new URL(path, page.url()).href);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(PHONE_WIDTH);

    await expect(shared.getByRole("timer")).toBeVisible();
    await expect(shared).toHaveCSS("color", "rgb(238, 228, 210)");
    await expect(
      shared.getByText(
        TIMER_COPY.nextWithMinutes(
          TIMER_COPY.next("break"),
          DEFAULT_BREAK_MINUTES,
        ),
      ),
    ).toBeVisible();

    await press(page, "Escape");
    await expect(opener).toBeFocused();
    await click(timerPreferences.startNewTimer(preferences));
    await select(page.getByRole(...named("combobox", TIMER_COPY.breakLabel)), {
      label: TIMER_COPY.minutes(NEW_BREAK_MINUTES),
    });
    await click(page.getByRole(...named("button", TIMER_COPY.start)));
    await expect(page).toHaveURL(ownPath);
    await expect(ownCountdown).toBeVisible();
    await expect(
      shared.getByText(
        TIMER_COPY.nextWithMinutes(TIMER_COPY.next("break"), NEW_BREAK_MINUTES),
      ),
    ).toBeVisible();
    await expect(visitor).toHaveURL(path);
    const response = await visitor.request.get(`/api/timer/${account.id}`);
    await expect(response).toBeOK();
    expect(await response.json()).toStrictEqual({
      workMinutes: DEFAULT_WORK_MINUTES,
      breakMinutes: NEW_BREAK_MINUTES,
      startMs: expect.any(Number),
    });
  });

  test("visitors copy the account timer they are watching", {
    tag: "@navigation-context",
  }, async ({ account, otherAccount, page, newDevice }) => {
    await logIn(page, account, "/timer/setup");
    await click(page.getByRole(...named("button", TIMER_COPY.start)));
    const sharedPath = sharedTimerPath(account.id);
    await expect(page).toHaveURL(sharedPath);

    const visitor = await (await newDevice()).newPage();
    await captureClipboard(visitor);
    await open(visitor, sharedPath);
    await expect(visitor.getByRole("main").getByRole("timer")).toBeVisible();
    await timerPreferences.open(visitor);
    await expectCopiedTimer(visitor, sharedPath);

    const other = await (await newDevice()).newPage();
    await addSession(other, otherAccount);
    await open(other, "/timer/setup");
    await select(other.getByRole(...named("combobox", TIMER_COPY.breakLabel)), {
      label: TIMER_COPY.minutes(NEW_BREAK_MINUTES),
    });
    await click(other.getByRole(...named("button", TIMER_COPY.start)));
    await expect(other).toHaveURL(sharedTimerPath(otherAccount.id));

    await captureClipboard(other);
    const themedPath = `${sharedPath}?theme=soot-brass`;
    await open(other, themedPath);
    const shared = other.getByRole("main");
    await expect(shared.getByRole("timer")).toBeVisible();
    await expect(
      shared.getByText(
        TIMER_COPY.nextWithMinutes(
          TIMER_COPY.next("break"),
          DEFAULT_BREAK_MINUTES,
        ),
      ),
    ).toBeVisible();
    const preferences = await timerPreferences.open(other);
    await expectCopiedTimer(other, themedPath);
    await expect(
      preferences.getByRole(...named("button", TIMER_COPY.makeStreamUrl)),
    ).toBeHidden();
    await expect(other).toHaveURL(themedPath);
  });
});
