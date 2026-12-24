import { expect, type Page, test } from "@playwright/test";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { GRIMOIRE_PANEL_COPY } from "@/copy/features/grimoires/grimoire-panel.ts";
import { named } from "../../../../../shared/stable/named.ts";
import { click } from "../../stable/playwright.ts";

const { expand, collapse }: typeof GRIMOIRE_OVERVIEW_COPY.panel =
  GRIMOIRE_OVERVIEW_COPY.panel;

async function open(page: Page): Promise<void> {
  await test.step("grimoirePanel.open", async () => {
    await click(page.getByRole(...named("button", expand)));
    await expect(page.getByRole(...named("button", collapse))).toBeVisible();
  });
}

// Opens one of the panel's folder tabs, such as Timer.
async function show(
  page: Page,
  tab: keyof typeof GRIMOIRE_PANEL_COPY.tabNames,
): Promise<void> {
  await test.step(`grimoirePanel.show ${tab}`, async () => {
    const folder = page.getByRole(
      ...named("tab", GRIMOIRE_PANEL_COPY.tabNames[tab]),
    );
    await click(folder);
    await expect(folder).toHaveAttribute("aria-selected", "true");
  });
}

const grimoirePanel: {
  readonly open: typeof open;
  readonly show: typeof show;
} = { open, show };

export { grimoirePanel };
