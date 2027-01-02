import type { Locator, Page } from "@playwright/test";
import { t } from "#samples/site-text.ts";
import { named } from "./named.ts";
import { openDialog } from "./open-dialog.ts";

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
