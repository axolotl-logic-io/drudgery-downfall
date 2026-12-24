import { expect } from "@playwright/test";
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
import { DARK_INK } from "#tests/runners/playwright/shared/theme-ink-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { THEME_COPY } from "@/copy/features/appearance/theme.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { sharedTimerPath } from "@/util/features/timer/shared-timer-path.ts";

const DEFAULT_WORK_MINUTES = 50;
const DEFAULT_BREAK_MINUTES = 10;
const NEW_BREAK_MINUTES = 5;

test.describe("the timer's OBS URL", () => {
  test("the Timer panel starts the current timer, and its OBS URL follows it while signed out", async ({
    account,
    page,
    newDevice,
  }) => {
    const path = `${sharedTimerPath(account.id)}?theme=dark`;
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
    await select(
      generator.getByRole(...named("combobox", TIMER_COPY.obsStyle)),
      { label: THEME_COPY.themes.dark },
    );
    await expect(
      generator.getByRole(...named("textbox", TIMER_COPY.obsUrl)),
    ).toHaveValue(new URL(path, page.url()).href);

    await expect(shared.getByRole("timer")).toBeVisible();
    await expect(shared).toHaveCSS("color", DARK_INK);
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
