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
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { obsTimerPath } from "@/client/shared/features/timer/shared-timer-path.ts";

const DEFAULT_WORK_MINUTES = 50;
const DEFAULT_BREAK_MINUTES = 10;
const NEW_BREAK_MINUTES = 5;

function nextBreak(minutes: number): string {
  return t("timer.nextWithMinutes", {
    label: t("timer.next", { phase: t("timer.phases.break") }),
    minutes,
  });
}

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
    await expect(shared.getByText(t("timer.sharedWaiting"))).toBeVisible();

    await logIn(page, account, "/timer");
    await expect(
      page.getByText(
        t("timer.idle", {
          panel: t("timer.openPanel"),
          button: t("timer.start"),
        }),
      ),
    ).toBeVisible();
    const panel = await timerPanel.open(page);
    await click(panel.getByRole(...named("button", t("timer.start"))));
    await expect(
      panel.getByRole(...named("button", t("timer.startAgain"))),
    ).toBeVisible();

    const opener = panel.getByRole(...named("button", t("timer.copyObsUrl")));
    await click(opener);
    const generator = page.getByRole(...named("dialog", t("timer.copyObsUrl")));
    await expect(
      generator.getByRole(...named("textbox", t("timer.obsUrl"))),
    ).toHaveValue(new URL(path, page.url()).href);

    await focusPage(visitor);
    await expect(shared.getByRole("timer")).toBeVisible();
    await expect(visitor.getByRole("banner")).toBeHidden();
    await expect(visitor.getByRole("button")).toHaveCount(0);
    await expect(
      shared.getByText(nextBreak(DEFAULT_BREAK_MINUTES)),
    ).toBeVisible();

    await press(page, "Escape");
    await expect(opener).toBeFocused();
    await select(panel.getByRole(...named("combobox", t("timer.breakLabel"))), {
      label: t("timer.minutes", { minutes: NEW_BREAK_MINUTES }),
    });
    await click(panel.getByRole(...named("button", t("timer.startAgain"))));
    await expect(panel.getByText(nextBreak(NEW_BREAK_MINUTES))).toBeVisible();
    await focusPage(visitor);
    await expect(shared.getByText(nextBreak(NEW_BREAK_MINUTES))).toBeVisible();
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
    await click(places.getByRole(...named("link", t("timer.heading"))));
    await expect(page).toHaveURL("/timer");
    await expect(page.getByRole("main").getByRole("timer")).toBeVisible();

    const timer = await timerPanel.open(page);
    await click(timer.getByRole(...named("button", t("timer.stop"))));
    await expect(
      page.getByText(
        t("timer.idle", {
          panel: t("timer.openPanel"),
          button: t("timer.start"),
        }),
      ),
    ).toBeVisible();
    await focusPage(visitor);
    await expect(shared.getByText(t("timer.sharedWaiting"))).toBeVisible();
  });
});
