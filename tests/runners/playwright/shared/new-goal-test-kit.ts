import type { Page } from "@playwright/test";
import { click, fill } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

/** Opens the form for a new goal on the Goals page, and fills it. */
async function fillNewGoal(page: Page, name: string): Promise<void> {
  await click(page.getByRole(...named("button", t("newGoal.open"))));
  await fill(page.getByRole(...named("textbox", t("newGoal.nameLabel"))), name);
  await fill(page.getByRole(...named("textbox", t("goalWhy.label"))), "Because it matters.");
}

export { fillNewGoal };
