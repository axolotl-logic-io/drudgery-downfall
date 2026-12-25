import { type Locator, type Page, test } from "@playwright/test";
import { openDialog } from "#tests/runners/playwright/shared/open-dialog-test-kit.ts";
import { sitePanel } from "#tests/runners/playwright/shared/parts/site-panel/playwright.ts";
import {
  click,
  fill,
  select,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

function trigger(panel: Locator): Locator {
  return panel.getByRole(...named("button", t("quickAdd.panelItem")));
}

function dialog(page: Page): Locator {
  return page.getByRole(...named("dialog", t("quickAdd.heading")));
}

function text(panel: Locator): Locator {
  return panel.getByRole(...named("textbox", t("taskWords.task")));
}

function submitButton(panel: Locator): Locator {
  return panel.getByRole(...named("button", t("quickAdd.save")));
}

function passage(panel: Locator): Locator {
  return panel.getByRole(...named("combobox", t("passages.fields.passage")));
}

async function open(page: Page): Promise<Locator> {
  const panel = await sitePanel.open(page);
  return await openDialog("quickAdd.open", trigger(panel), dialog(page));
}

async function prepare(
  panel: Locator,
  value: string,
  passageName?: string,
): Promise<void> {
  if (passageName !== undefined) {
    await test.step("quickAdd.selectPassage", () =>
      select(passage(panel), { label: passageName }));
  }

  await test.step("quickAdd.prepare", () => fill(text(panel), value));
}

async function add(
  panel: Locator,
  value: string,
  passageName?: string,
): Promise<void> {
  await test.step("quickAdd.add", async () => {
    await prepare(panel, value, passageName);
    await click(submitButton(panel));
  });
}

const quickAdd: {
  readonly add: typeof add;
  readonly open: typeof open;
  readonly prepare: typeof prepare;
  readonly submitButton: typeof submitButton;
} = { add, open, prepare, submitButton };

export { quickAdd };
