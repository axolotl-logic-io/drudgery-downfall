import { describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { panelHeader } from "#tests/runners/vitest/browser/shared/parts/side-panel/browser.ts";
import { toggleColors } from "#tests/runners/vitest/browser/shared/parts/side-panel/header.ts";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  PHONE_VIEWPORT,
  reduceMotion,
  settled,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { PageHeader } from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";

const GRIMOIRES_LINK = "Grimoires";

describe("a drawer's header on a touch screen", () => {
  test("tapping the header closes the drawer without hover", async () => {
    await reduceMotion();
    await setViewport(PHONE_VIEWPORT);
    await render(
      <PageHeader
        panel={<SitePanel links={<a href="/grimoires">{GRIMOIRES_LINK}</a>} />}
      />,
    );
    await commands.tap(sitePanel.trigger().selector);

    const panel = sitePanel.dialog();
    const toggle = sitePanel.closeButton();
    await settled(panel, "The site panel drawer");
    const afterTap = toggleColors(toggle.element());

    await panel.hover();

    expect(toggleColors(toggle.element())).toStrictEqual(afterTap);

    await panelHeader(panel).hover();

    expect(toggleColors(toggle.element())).toStrictEqual(afterTap);

    await toggle.hover();

    expect(toggleColors(toggle.element())).toStrictEqual(afterTap);

    await commands.tap(panelHeader(panel).selector);

    await expect.element(toggle).not.toBeInTheDocument();
    await expect.element(sitePanel.trigger()).toHaveFocus();
  });
});
