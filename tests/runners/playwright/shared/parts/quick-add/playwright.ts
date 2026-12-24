import { expect, type Locator, type Page, test } from "@playwright/test";
import { sitePanel } from "#tests/runners/playwright/shared/parts/site-panel/playwright.ts";
import {
  click,
  fill,
  select,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";

function trigger(panel: Locator): Locator {
  return panel.getByRole(...named("button", QUICK_ADD_COPY.panelItem));
}

function dialog(page: Page): Locator {
  return page.getByRole(...named("dialog", QUICK_ADD_COPY.heading));
}

function text(panel: Locator): Locator {
  return panel.getByRole(...named("textbox", QUICK_ADD_COPY.textLabel));
}

function submitButton(panel: Locator): Locator {
  return panel.getByRole(...named("button", QUICK_ADD_COPY.save));
}

function passage(panel: Locator): Locator {
  return panel.getByRole(...named("combobox", QUICK_ADD_COPY.passageLabel));
}

async function open(page: Page): Promise<Locator> {
  const panel = await sitePanel.open(page);
  return await test.step("quickAdd.open", async () => {
    await click(trigger(panel));
    const form = dialog(page);
    await expect(form).toBeVisible();
    return form;
  });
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
