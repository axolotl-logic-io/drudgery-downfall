import { type Locator, page } from "vitest/browser";
import {
  click,
  settled,
  shown,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import type { GRIMOIRE_PANEL_COPY } from "@/copy/features/grimoires/grimoire-panel.ts";

const { panel }: typeof GRIMOIRE_OVERVIEW_COPY = GRIMOIRE_OVERVIEW_COPY;

function trigger(
  name: string = panel.expand,
  scope: Pick<Locator, "getByRole"> = page,
): Locator {
  return scope.getByRole(...named("button", name, { includeHidden: true }));
}

function closeButton(name: string = panel.collapse): Locator {
  return page.getByRole(...named("button", name));
}

function dialog(name: string = panel.label): Locator {
  return page.getByRole(...named("dialog", name));
}

// One of the panel's folder tabs, such as Timer.
function tab(
  name: (typeof GRIMOIRE_PANEL_COPY.tabNames)[keyof typeof GRIMOIRE_PANEL_COPY.tabNames],
): Locator {
  return dialog().getByRole(...named("tab", name));
}

function sidebar(): Locator {
  return page.getByRole(...named("complementary", panel.label));
}

// The motion test records transitions on the dialog even while closed.
function frame(): HTMLDialogElement {
  const element = document.querySelector(
    ".grimoire-layout > dialog[data-side-panel]",
  );
  if (!(element instanceof HTMLDialogElement)) {
    throw new Error("The grimoire panel is not in the page");
  }
  return element;
}

async function open(): Promise<void> {
  await click(trigger());
  await shown(closeButton());
  await settled();
}

const grimoirePanel: {
  readonly closeButton: typeof closeButton;
  readonly dialog: typeof dialog;
  readonly frame: typeof frame;
  readonly open: typeof open;
  readonly sidebar: typeof sidebar;
  readonly tab: typeof tab;
  readonly trigger: typeof trigger;
} = { closeButton, dialog, frame, open, sidebar, tab, trigger };

export { grimoirePanel };
