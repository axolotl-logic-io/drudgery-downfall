import { type Locator, page } from "vitest/browser";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import {
  click,
  shown,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";

function trigger(): Locator {
  return sitePanel
    .dialog()
    .getByRole(...named("button", QUICK_ADD_COPY.panelItem));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", QUICK_ADD_COPY.heading));
}

function text(): Locator {
  return dialog().getByRole(...named("textbox", QUICK_ADD_COPY.textLabel));
}

function passage(): Locator {
  return dialog().getByRole(...named("combobox", QUICK_ADD_COPY.passageLabel));
}

function grimoire(): Locator {
  return dialog().getByRole(...named("combobox", QUICK_ADD_COPY.grimoireLabel));
}

function submitButton(): Locator {
  return dialog().getByRole(...named("button", QUICK_ADD_COPY.save));
}

function closeButton(): Locator {
  return dialog().getByRole(...named("button", QUICK_ADD_COPY.close));
}

async function open({ loading = false } = {}): Promise<void> {
  await sitePanel.open();
  await click(trigger());
  if (!loading) {
    await shown(dialog());
  }
}

const quickAdd: {
  readonly closeButton: typeof closeButton;
  readonly dialog: typeof dialog;
  readonly grimoire: typeof grimoire;
  readonly open: typeof open;
  readonly passage: typeof passage;
  readonly submitButton: typeof submitButton;
  readonly text: typeof text;
  readonly trigger: typeof trigger;
} = {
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
