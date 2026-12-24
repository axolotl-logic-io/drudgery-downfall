import { expect, type Locator, type Page, test } from "@playwright/test";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";

function trigger(page: Page): Locator {
  return page.getByRole(...named("button", TIMER_COPY.openPanel));
}

function dialog(page: Page): Locator {
  return page.getByRole(...named("dialog", TIMER_COPY.panelLabel));
}

async function open(page: Page): Promise<Locator> {
  return await test.step("timerPanel.open", async () => {
    await click(trigger(page));
    const panel = dialog(page);
    await expect(panel).toBeVisible();
    return panel;
  });
}

const timerPanel: {
  readonly open: typeof open;
  readonly trigger: typeof trigger;
} = { open, trigger };

export { timerPanel };
