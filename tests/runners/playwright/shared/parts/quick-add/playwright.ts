import { type Locator, type Page, test } from "@playwright/test";
import { openDialog } from "#tests/runners/playwright/shared/open-dialog-test-kit.ts";
import { sitePanel } from "#tests/runners/playwright/shared/parts/site-panel/playwright.ts";
import {
  check,
  click,
  fill,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { quickAddPassageName } from "#tests/shared/parts/quick-add/names.ts";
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

function passage(panel: Locator, name: string): Locator {
  return panel.getByRole(...named("radio", quickAddPassageName(name, "task")));
}

async function open(page: Page): Promise<Locator> {
  const panel = await sitePanel.open(page);
  return await openDialog("quickAdd.open", trigger(panel), dialog(page));
}

async function prepare(
  panel: Locator,
  value: string,
  passageName: string,
): Promise<void> {
  await test.step("quickAdd.prepare", async () => {
    await fill(text(panel), value);
    await click(panel.getByRole(...named("button", t("quickAdd.toGrimoire"))));
    await click(panel.getByRole(...named("button", t("quickAdd.toPassage"))));
    await check(passage(panel, passageName));
  });
}

async function add(
  panel: Locator,
  value: string,
  passageName: string,
): Promise<void> {
  await test.step("quickAdd.add", async () => {
    await prepare(panel, value, passageName);
    await click(submitButton(panel));
  });
}

async function addToNewPassage(
  panel: Locator,
  value: string,
  passageName: string,
): Promise<void> {
  await test.step("quickAdd.addToNewPassage", async () => {
    await fill(text(panel), value);
    await click(panel.getByRole(...named("button", t("quickAdd.toGrimoire"))));
    await click(panel.getByRole(...named("button", t("quickAdd.toPassage"))));
    await check(panel.getByRole(...named("radio", t("quickAdd.newPassage"))));
    await fill(
      panel.getByRole(...named("textbox", t("passages.fields.name"))),
      passageName,
    );
    await click(submitButton(panel));
  });
}

const quickAdd: {
  readonly add: typeof add;
  readonly addToNewPassage: typeof addToNewPassage;
  readonly open: typeof open;
  readonly prepare: typeof prepare;
  readonly submitButton: typeof submitButton;
  readonly text: typeof text;
} = { add, addToNewPassage, open, prepare, submitButton, text };

export { quickAdd };
