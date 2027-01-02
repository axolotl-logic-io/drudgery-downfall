import { expect, type Page, test } from "@playwright/test";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { SiteMessages } from "@/i18n/translate.ts";

async function open(page: Page): Promise<void> {
  await test.step("essayPanel.open", async () => {
    await click(page.getByRole(...named("button", t("essayPanel.open"))));
    await expect(page.getByRole(...named("button", t("essayPanel.close")))).toBeVisible();
  });
}

async function close(page: Page): Promise<void> {
  await test.step("essayPanel.close", async () => {
    await click(page.getByRole(...named("button", t("essayPanel.close"))));
    await expect(page.getByRole(...named("button", t("essayPanel.open")))).toBeVisible();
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
  readonly close: typeof close;
  readonly show: typeof show;
} = { open, close, show };

export { essayPanel };
