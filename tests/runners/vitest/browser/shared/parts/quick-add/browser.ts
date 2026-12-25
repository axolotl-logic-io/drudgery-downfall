import { type Locator, page } from "vitest/browser";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import {
  click,
  shown,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

function trigger(): Locator {
  return sitePanel
    .dialog()
    .getByRole(...named("button", t("quickAdd.panelItem")));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", t("quickAdd.heading")));
}

function text(): Locator {
  return dialog().getByRole(...named("textbox", t("taskWords.task")));
}

function passage(): Locator {
  return dialog().getByRole(...named("combobox", t("passages.fields.passage")));
}

function grimoire(): Locator {
  return dialog().getByRole(
    ...named("combobox", t("passages.fields.grimoire")),
  );
}

function submitButton(): Locator {
  return dialog().getByRole(...named("button", t("quickAdd.save")));
}

function closeButton(): Locator {
  return dialog().getByRole(...named("button", t("quickAdd.close")));
}

async function open(): Promise<void> {
  await sitePanel.open();
  await click(trigger());
  await shown(dialog());
}

const quickAdd = {
  closeButton,
  dialog,
  grimoire,
  open,
  passage,
  submitButton,
  text,
  trigger,
};

export { quickAdd };
