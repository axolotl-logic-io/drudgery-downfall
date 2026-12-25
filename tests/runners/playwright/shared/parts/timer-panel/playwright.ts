import type { Locator, Page } from "@playwright/test";
import { openDialog } from "#tests/runners/playwright/shared/open-dialog-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";

function trigger(page: Page): Locator {
  return page.getByRole(...named("button", TIMER_COPY.openPanel));
}

function dialog(page: Page): Locator {
  return page.getByRole(...named("dialog", TIMER_COPY.panelLabel));
}

function open(page: Page): Promise<Locator> {
  return openDialog("timerPanel.open", trigger(page), dialog(page));
}

const timerPanel: {
  readonly open: typeof open;
  readonly trigger: typeof trigger;
} = { open, trigger };

export { timerPanel };
