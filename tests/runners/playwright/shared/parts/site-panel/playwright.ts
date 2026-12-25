import type { Locator, Page } from "@playwright/test";
import { openDialog } from "#tests/runners/playwright/shared/open-dialog-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

function trigger(scope: Page | Locator): Locator {
  return scope.getByRole(...named("button", t("sitePanel.title")));
}

function dialog(page: Page): Locator {
  return page.getByRole(...named("dialog", t("sitePanel.title")));
}

function closeButton(page: Page): Locator {
  return dialog(page).getByRole(...named("button", t("sitePanel.close")));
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
