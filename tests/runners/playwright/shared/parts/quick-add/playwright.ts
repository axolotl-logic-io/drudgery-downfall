import { type Locator, type Page, test } from "@playwright/test";
import { openDialog } from "#tests/runners/playwright/shared/open-dialog-test-kit.ts";
import { sitePanel } from "#tests/runners/playwright/shared/parts/site-panel/playwright.ts";
import { check, click, fill } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { quickAddCollectionName } from "#tests/shared/parts/quick-add/names.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";

function trigger(panel: Locator): Locator {
  return panel.getByRole(...named("button", t("quickAdd.panelItem")));
}

function dialog(page: Page): Locator {
  return page.getByRole(...named("dialog", t("quickAdd.heading")));
}

function text(panel: Locator): Locator {
  return panel.getByRole(...named("textbox", t("quickAdd.text")));
}

function submitButton(panel: Locator): Locator {
  return panel.getByRole(...named("button", t("quickAdd.save")));
}

function collection(panel: Locator, kind: ListPassageKind): Locator {
  return panel.getByRole(...named("radio", quickAddCollectionName(kind)));
}

async function open(page: Page): Promise<Locator> {
  const panel = await sitePanel.open(page);
  return await openDialog("quickAdd.open", trigger(panel), dialog(page));
}

async function prepare(panel: Locator, value: string, kind: ListPassageKind): Promise<void> {
  await test.step("quickAdd.prepare", async () => {
    await fill(text(panel), value);
    await click(panel.getByRole(...named("button", t("quickAdd.toGoal"))));
    await click(panel.getByRole(...named("button", t("quickAdd.toCollection"))));
    await check(collection(panel, kind));
  });
}

async function add(panel: Locator, value: string, kind: ListPassageKind): Promise<void> {
  await test.step("quickAdd.add", async () => {
    await prepare(panel, value, kind);
    await click(submitButton(panel));
  });
}

const quickAdd: {
  readonly add: typeof add;
  readonly dialog: typeof dialog;
  readonly open: typeof open;
  readonly prepare: typeof prepare;
  readonly submitButton: typeof submitButton;
  readonly text: typeof text;
} = { add, dialog, open, prepare, submitButton, text };

export { quickAdd };
