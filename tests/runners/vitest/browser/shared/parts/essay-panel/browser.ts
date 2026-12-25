import { type Locator, page } from "vitest/browser";
import {
  click,
  settled,
  shown,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import { ESSAY_PANEL_COPY } from "@/copy/features/essays/essay-panel.ts";

function trigger(): Locator {
  return page.getByRole(
    ...named("button", ESSAY_PANEL_COPY.open, { includeHidden: true }),
  );
}

function closeButton(): Locator {
  return page.getByRole(...named("button", ESSAY_PANEL_COPY.close));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", ESSAY_PANEL_COPY.label));
}

function tab(
  name: (typeof ESSAY_PANEL_COPY.tabNames)[keyof typeof ESSAY_PANEL_COPY.tabNames],
): Locator {
  return dialog().getByRole(...named("tab", name));
}

function sidebar(): Locator {
  return page.getByRole(...named("complementary", ESSAY_PANEL_COPY.label));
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
