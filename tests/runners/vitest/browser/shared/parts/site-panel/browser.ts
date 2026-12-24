// For the site panel's browser tests: the panel the way the user meets it
// (open it, choose a theme, close it), and the theme the page has applied.
// On a wide screen, such as the tests' own laptop, the panel docks over the
// page; narrower, it is a modal drawer.

import { type Locator, page } from "vitest/browser";
import { swatchLabel } from "#tests/runners/vitest/browser/shared/parts/appearance/browser.ts";
import {
  checked,
  click,
  gone,
  press,
  settled,
  shown,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import { THEME_ATTRIBUTE } from "@/components/features/appearance/theme-choice.ts";
import { SITE_PANEL_COPY } from "@/copy/shared/site.ts";

// The theme on <html>, as the page applies it.
function appliedTheme(): string | null {
  return document.documentElement.getAttribute(THEME_ATTRIBUTE);
}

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
  if (page.getByRole("tooltip").query() !== null) {
    await press("{Escape}");
  }
  if (dialog().element().matches(":modal")) {
    await press("{Escape}");
  } else {
    await click(closeButton());
  }
  await gone(dialog());
}

// The radio button named name in the panel's group, such as the Theme
// choices.
function choice(group: string, name: string): Locator {
  return page
    .getByRole(...named("group", group))
    .getByRole(...named("radio", name));
}

// Chooses name in the panel's group, which stays open, by clicking its
// label, as the user does: a mode's radio button is hidden under it.
async function choose(group: string, name: string): Promise<void> {
  const radio = choice(group, name);
  const label = swatchLabel(radio.element());
  await click(label);
  await checked(radio);
}

const sitePanel: {
  readonly appliedTheme: typeof appliedTheme;
  readonly choice: typeof choice;
  readonly choose: typeof choose;
  readonly close: typeof close;
  readonly closeButton: typeof closeButton;
  readonly dialog: typeof dialog;
  readonly open: typeof open;
  readonly trigger: typeof trigger;
} = {
  appliedTheme,
  choice,
  choose,
  close,
  closeButton,
  dialog,
  open,
  trigger,
};

export { sitePanel };
