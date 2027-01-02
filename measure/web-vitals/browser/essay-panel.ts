import { expect, type Page, test } from "@playwright/test";
import { t } from "#samples/site-text.ts";
import type { SiteMessages } from "@/i18n/translate.ts";
import { named } from "./named.ts";
import { click } from "./page-actions.ts";

async function open(page: Page): Promise<void> {
  await test.step("essayPanel.open", async () => {
    await click(page.getByRole(...named("button", t("essayPanel.open"))));
    await expect(page.getByRole(...named("button", t("essayPanel.close")))).toBeVisible();
  });
}

async function show(page: Page, tab: keyof SiteMessages["essayPanel"]["tabNames"]): Promise<void> {
  await test.step(`essayPanel.show ${tab}`, async () => {
    const folder = page.getByRole(...named("tab", t(`essayPanel.tabNames.${tab}`)));
    await click(folder);
    await expect(folder).toHaveAttribute("aria-selected", "true");
  });
}

const essayPanel: {
  readonly open: typeof open;
  readonly show: typeof show;
} = { open, show };

export { essayPanel };
