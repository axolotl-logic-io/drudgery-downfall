import type { Locator, Page } from "@playwright/test";
import { openDialog } from "#tests/runners/playwright/shared/open-dialog-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

function trigger(page: Page): Locator {
  return page.getByRole(...named("button", t("timer.openPanel")));
}

function dialog(page: Page): Locator {
  return page.getByRole(...named("dialog", t("timer.panelLabel")));
}

function open(page: Page): Promise<Locator> {
  return openDialog("timerPanel.open", trigger(page), dialog(page));
}

const timerPanel: {
  readonly open: typeof open;
  readonly trigger: typeof trigger;
} = { open, trigger };

export { timerPanel };
