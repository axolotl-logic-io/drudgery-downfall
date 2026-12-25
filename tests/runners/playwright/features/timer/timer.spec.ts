import { expect, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { sitePanel } from "#tests/runners/playwright/shared/parts/site-panel/playwright.ts";
import { timerPanel } from "#tests/runners/playwright/shared/parts/timer-panel/playwright.ts";
import {
  click,
  open,
  press,
  select,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { obsTimerPath } from "@/util/features/timer/shared-timer-path.ts";

const DEFAULT_WORK_MINUTES = 50;
const NEW_BREAK_MINUTES = 5;

// The shared page asks again only every 30 seconds.
async function focusPage(page: Page): Promise<void> {
  await page.evaluate(() => {
    globalThis.dispatchEvent(new Event("focus"));
  });
}

test.describe("the timer's OBS URL", () => {
  test("the Timer panel starts and stops the current timer, and its OBS URL follows it while signed out", async ({
    account,
    page,
    newDevice,
  }) => {
    const path = obsTimerPath(account.id);
    const visitor = await (await newDevice()).newPage();
    await open(visitor, path);
    const shared = visitor.getByRole("main");
    await expect(shared.getByText(TIMER_COPY.sharedWaiting)).toBeVisible();

    await logIn(page, account, "/timer");
    await expect(page.getByText(TIMER_COPY.idle)).toBeVisible();
    const panel = await timerPanel.open(page);
    await click(panel.getByRole(...named("button", TIMER_COPY.start)));
    await expect(
      panel.getByRole(...named("button", TIMER_COPY.startAgain)),
    ).toBeVisible();

    const opener = panel.getByRole(...named("button", TIMER_COPY.copyObsUrl));
    await click(opener);
    const generator = page.getByRole(...named("dialog", TIMER_COPY.copyObsUrl));
    await expect(
      generator.getByRole(...named("textbox", TIMER_COPY.obsUrl)),
    ).toHaveValue(new URL(path, page.url()).href);

    await focusPage(visitor);
    await expect(shared.getByRole("timer")).toBeVisible();
    await expect(visitor.getByRole("banner")).toBeHidden();
    await expect(visitor.getByRole("button")).toHaveCount(0);
    await expect(shared.getByText("Next · Break 10 min")).toBeVisible();

    await press(page, "Escape");
    await expect(opener).toBeFocused();
    await select(panel.getByRole(...named("combobox", TIMER_COPY.breakLabel)), {
      label: TIMER_COPY.minutes(NEW_BREAK_MINUTES),
    });
    await click(panel.getByRole(...named("button", TIMER_COPY.startAgain)));
    await expect(panel.getByText("Next · Break 5 min")).toBeVisible();
    await focusPage(visitor);
    await expect(shared.getByText("Next · Break 5 min")).toBeVisible();
    await expect(visitor).toHaveURL(path);
    const response = await visitor.request.get(`/api/timer/${account.id}`);
    await expect(response).toBeOK();
    expect(await response.json()).toStrictEqual({
      revision: 2,
      schedule: {
        workMinutes: DEFAULT_WORK_MINUTES,
        breakMinutes: NEW_BREAK_MINUTES,
        startMs: expect.any(Number),
      },
    });

    await open(page, "/");
    const places = await sitePanel.open(page);
    await click(places.getByRole(...named("link", TIMER_COPY.heading)));
    await expect(page).toHaveURL("/timer");
    await expect(page.getByRole("main").getByRole("timer")).toBeVisible();

    const timer = await timerPanel.open(page);
    await click(timer.getByRole(...named("button", TIMER_COPY.stop)));
    await expect(page.getByText(TIMER_COPY.idle)).toBeVisible();
    await focusPage(visitor);
    await expect(shared.getByText(TIMER_COPY.sharedWaiting)).toBeVisible();
  });
});
