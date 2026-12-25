import { type Locator, page } from "vitest/browser";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function nameField(): Locator {
  return page.getByRole(...named("textbox", t("account.nameLabel")));
}

export { button, nameField };
