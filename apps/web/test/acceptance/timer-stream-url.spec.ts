import { expect } from "@playwright/test";
import { THEME_COPY } from "@/shared/presentation/copy/theme.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { sharedTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import { sitePanel } from "../support/parts/site-panel/playwright.ts";
import { timerPanel } from "../support/parts/timer-panel/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, open, press, select } from "../support/stable/playwright.ts";

const PHONE_WIDTH = 320;
const PHONE_HEIGHT = 568;
const DEFAULT_WORK_MINUTES = 50;
const DEFAULT_BREAK_MINUTES = 10;
const NEW_BREAK_MINUTES = 5;

test.describe("use_case_timer_stream_url", () => {
  test("the Timer panel starts the current timer, and its Stream URL follows it while signed out", {
    tag: ["@navigation-context", "@cross-browser"],
  }, async ({ account, page, newDevice }) => {
    const path = `${sharedTimerPath(account.id)}?theme=soot-brass`;
    const visitor = await (await newDevice()).newPage();
    await open(visitor, path);
    const shared = visitor.getByRole("main");
    await expect(shared.getByText(TIMER_COPY.sharedWaiting)).toBeVisible();

    await page.setViewportSize({ width: PHONE_WIDTH, height: PHONE_HEIGHT });
    await logIn(page, account, "/timer");
    await expect(page.getByText(TIMER_COPY.idle)).toBeVisible();
    const panel = await timerPanel.open(page);
    await click(panel.getByRole(...named("button", TIMER_COPY.start)));
    await expect(
      panel.getByRole(...named("button", TIMER_COPY.startAgain)),
    ).toBeVisible();

    const opener = panel.getByRole(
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
    await select(panel.getByRole(...named("combobox", TIMER_COPY.breakLabel)), {
      label: TIMER_COPY.minutes(NEW_BREAK_MINUTES),
    });
    await click(panel.getByRole(...named("button", TIMER_COPY.startAgain)));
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

    await open(page, "/");
    const places = await sitePanel.open(page);
    await click(places.getByRole(...named("link", TIMER_COPY.panelLink)));
    await expect(page).toHaveURL("/timer");
    await expect(page.getByRole("main").getByRole("timer")).toBeVisible();
  });
});
