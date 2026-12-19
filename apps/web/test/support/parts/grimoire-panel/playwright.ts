import { expect, type Locator, type Page, test } from "@playwright/test";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { GRIMOIRE_PANEL_COPY } from "@/shared/presentation/copy/grimoire-sidebar.ts";
import { named } from "../../stable/named.ts";
import { click } from "../../stable/playwright.ts";
import { panelHeader } from "../side-panel/playwright.ts";

const { expand, collapse }: typeof GRIMOIRE_OVERVIEW_COPY.panel =
  GRIMOIRE_OVERVIEW_COPY.panel;

function trigger(scope: Page | Locator): Locator {
  return scope.getByRole(...named("button", expand));
}

function closeButton(page: Page): Locator {
  return page.getByRole(...named("button", collapse));
}

function header(page: Page): Locator {
  return panelHeader(
    page.getByRole(...named("dialog", GRIMOIRE_OVERVIEW_COPY.panel.label)),
  );
}

async function open(page: Page): Promise<void> {
  await test.step("questPanel.open", async () => {
    await click(trigger(page));
    await expect(closeButton(page)).toBeVisible();
  });
}

async function close(page: Page): Promise<void> {
  await test.step("questPanel.close", async () => {
    const button = closeButton(page);
    await click(button);
    await expect(button).toBeHidden();
  });
}

// Opens one of the panel's folder tabs, such as Timer.
async function show(
  page: Page,
  tab: keyof typeof GRIMOIRE_PANEL_COPY.tabNames,
): Promise<void> {
  await test.step(`questPanel.show ${tab}`, async () => {
    const folder = page.getByRole(
      ...named("tab", GRIMOIRE_PANEL_COPY.tabNames[tab]),
    );
    await click(folder);
    await expect(folder).toHaveAttribute("aria-selected", "true");
  });
}

const grimoirePanel: {
  readonly close: typeof close;
  readonly closeButton: typeof closeButton;
  readonly header: typeof header;
  readonly open: typeof open;
  readonly show: typeof show;
  readonly trigger: typeof trigger;
} = { close, closeButton, header, open, show, trigger };

export { grimoirePanel };
