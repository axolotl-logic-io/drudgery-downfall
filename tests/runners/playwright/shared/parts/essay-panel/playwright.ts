import { expect, type Page, test } from "@playwright/test";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { ESSAY_PANEL_COPY } from "@/copy/features/essays/essay-panel.ts";

async function open(page: Page): Promise<void> {
  await test.step("essayPanel.open", async () => {
    await click(page.getByRole(...named("button", ESSAY_PANEL_COPY.open)));
    await expect(
      page.getByRole(...named("button", ESSAY_PANEL_COPY.close)),
    ).toBeVisible();
  });
}

async function show(
  page: Page,
  tab: keyof typeof ESSAY_PANEL_COPY.tabNames,
): Promise<void> {
  await test.step(`essayPanel.show ${tab}`, async () => {
    const folder = page.getByRole(
      ...named("tab", ESSAY_PANEL_COPY.tabNames[tab]),
    );
    await click(folder);
    await expect(folder).toHaveAttribute("aria-selected", "true");
  });
}

const essayPanel: {
  readonly open: typeof open;
  readonly show: typeof show;
} = { open, show };

export { essayPanel };
