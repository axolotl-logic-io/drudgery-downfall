import type { Locator, Page } from "@playwright/test";
import { t } from "#samples/site-text.ts";
import { named } from "./named.ts";
import { openDialog } from "./open-dialog.ts";
import { click } from "./page-actions.ts";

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

async function goHome(page: Page): Promise<void> {
  const panel = await open(page);
  await click(panel.getByRole(...named("link", t("home.heading"))));
}

const sitePanel: {
  readonly closeButton: typeof closeButton;
  readonly goHome: typeof goHome;
  readonly open: typeof open;
  readonly trigger: typeof trigger;
} = { closeButton, goHome, open, trigger };

export { sitePanel };
