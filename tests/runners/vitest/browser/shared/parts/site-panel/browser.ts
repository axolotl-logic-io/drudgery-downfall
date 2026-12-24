// For the site panel's browser tests: the panel the way the user meets it
// (open it, close it).
// On a wide screen, such as the tests' own laptop, the panel docks over the
// page; narrower, it is a modal drawer.

import { type Locator, page } from "vitest/browser";
import {
  click,
  gone,
  press,
  settled,
  shown,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import { SITE_PANEL_COPY } from "@/copy/shared/site.ts";

// The button under the header that opens the site panel.
function trigger(scope: Pick<Locator, "getByRole"> = page): Locator {
  return scope.getByRole(...named("button", SITE_PANEL_COPY.title));
}

// The open site panel's close button, in the place of trigger.
function closeButton(): Locator {
  return page.getByRole(...named("button", SITE_PANEL_COPY.close));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", SITE_PANEL_COPY.title));
}

// Opens the panel, and waits until it has slid all the way in.
async function open(): Promise<void> {
  await click(trigger());
  const panel = dialog();
  await shown(panel);
  await settled(panel, "The site panel");
}

// Closes the panel, and waits until it has gone: a drawer with Escape, and
// a docked panel, which Escape leaves open, with its close button.
async function close(): Promise<void> {
  if (dialog().element().matches(":modal")) {
    await press("{Escape}");
  } else {
    await click(closeButton());
  }
  await gone(dialog());
}

const sitePanel: {
  readonly close: typeof close;
  readonly closeButton: typeof closeButton;
  readonly dialog: typeof dialog;
  readonly open: typeof open;
  readonly trigger: typeof trigger;
} = {
  close,
  closeButton,
  dialog,
  open,
  trigger,
};

export { sitePanel };
