import { type Locator, page } from "vitest/browser";
import { named } from "#tests/shared/stable/named.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function nameField(): Locator {
  return page.getByRole(...named("textbox", ACCOUNT_COPY.nameLabel));
}

export { button, nameField };
