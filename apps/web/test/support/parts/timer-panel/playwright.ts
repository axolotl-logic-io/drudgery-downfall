import { expect, type Locator, type Page, test } from "@playwright/test";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { named } from "../../stable/named.ts";
import { click } from "../../stable/playwright.ts";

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
  readonly dialog: typeof dialog;
  readonly open: typeof open;
  readonly trigger: typeof trigger;
} = { dialog, open, trigger };

export { timerPanel };
