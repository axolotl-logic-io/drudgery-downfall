import type { Locator, Page } from "@playwright/test";
import { openDialog } from "#tests/runners/playwright/shared/open-dialog-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { SITE_PANEL_COPY } from "@/copy/shared/site.ts";

function trigger(scope: Page | Locator): Locator {
  return scope.getByRole(...named("button", SITE_PANEL_COPY.title));
}

function dialog(page: Page): Locator {
  return page.getByRole(...named("dialog", SITE_PANEL_COPY.title));
}

function closeButton(page: Page): Locator {
  return dialog(page).getByRole(...named("button", SITE_PANEL_COPY.close));
}

function open(page: Page): Promise<Locator> {
  return openDialog("sitePanel.open", trigger(page), dialog(page));
}

const sitePanel: {
  readonly closeButton: typeof closeButton;
  readonly open: typeof open;
  readonly trigger: typeof trigger;
} = { closeButton, open, trigger };

export { sitePanel };
