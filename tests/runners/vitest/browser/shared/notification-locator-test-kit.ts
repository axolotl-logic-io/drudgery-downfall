import { type Locator, page } from "vitest/browser";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

/** Every open notification has this button, whatever it says. */
function closeNotification(): Locator {
  return page.getByRole(...named("button", t("site.closeNotification")));
}

export { closeNotification };
