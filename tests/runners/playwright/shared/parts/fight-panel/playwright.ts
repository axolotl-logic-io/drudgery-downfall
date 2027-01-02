import { expect, type Locator, type Page, test } from "@playwright/test";
import { openDialog } from "#tests/runners/playwright/shared/open-dialog-test-kit.ts";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { SiteMessages } from "@/i18n/translate.ts";

/** Opens the panel that a fight's host has. A guest's is the Timer panel. */
function open(page: Page): Promise<Locator> {
  return openDialog(
    "fightPanel.open",
    page.getByRole(...named("button", t("skirmish.panel.open"))),
    page.getByRole(...named("dialog", t("skirmish.panel.label"))),
  );
}

async function show(
  panel: Locator,
  tab: keyof SiteMessages["skirmish"]["panel"]["tabNames"],
): Promise<void> {
  await test.step(`fightPanel.show ${tab}`, async () => {
    const folder = panel.getByRole(...named("tab", t(`skirmish.panel.tabNames.${tab}`)));
    await click(folder);
    await expect(folder).toHaveAttribute("aria-selected", "true");
  });
}

const fightPanel: {
  readonly open: typeof open;
  readonly show: typeof show;
} = { open, show };

export { fightPanel };
