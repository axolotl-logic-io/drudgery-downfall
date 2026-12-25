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

function trigger(scope: Pick<Locator, "getByRole"> = page): Locator {
  return scope.getByRole(...named("button", SITE_PANEL_COPY.title));
}

function closeButton(): Locator {
  return page.getByRole(...named("button", SITE_PANEL_COPY.close));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", SITE_PANEL_COPY.title));
}

async function open(): Promise<void> {
  await click(trigger());
  const panel = dialog();
  await shown(panel);
  await settled(panel, "The site panel");
}

async function close(): Promise<void> {
  if (dialog().element().matches(":modal")) {
    await press("{Escape}");
  } else {
    await click(closeButton());
  }
  await gone(dialog());
}

const sitePanel = {
  close,
  closeButton,
  dialog,
  open,
  trigger,
};

export { sitePanel };
