import { type Locator, page } from "vitest/browser";
import {
  click,
  gone,
  press,
  settled,
  shown,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

function trigger(scope: Pick<Locator, "getByRole"> = page): Locator {
  return scope.getByRole(...named("button", t("sitePanel.title")));
}

function closeButton(): Locator {
  return page.getByRole(...named("button", t("sitePanel.close")));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", t("sitePanel.title")));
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
