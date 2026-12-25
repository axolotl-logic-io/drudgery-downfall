import { type Locator, page } from "vitest/browser";
import {
  click,
  settled,
  shown,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

function trigger(): Locator {
  return page.getByRole(
    ...named("button", t("essayPanel.open"), { includeHidden: true }),
  );
}

function closeButton(): Locator {
  return page.getByRole(...named("button", t("essayPanel.close")));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", t("essayPanel.label")));
}

function tab(name: string): Locator {
  return dialog().getByRole(...named("tab", name));
}

function sidebar(): Locator {
  return page.getByRole(...named("complementary", t("essayPanel.label")));
}

function frame(): HTMLDialogElement {
  const element = document.querySelector(
    ".essay-panel-layout > dialog[data-side-panel]",
  );
  if (!(element instanceof HTMLDialogElement)) {
    throw new Error("The Essay panel is not in the page");
  }
  return element;
}

async function open(): Promise<void> {
  await click(trigger());
  await shown(closeButton());
  await settled();
}

const essayPanel = {
  closeButton,
  dialog,
  frame,
  open,
  sidebar,
  tab,
  trigger,
};

export { essayPanel };
