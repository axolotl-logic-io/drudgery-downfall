import { describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { render } from "vitest-browser-react";
import { PageHeader } from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { panelHeader } from "../../../../support/parts/side-panel/browser.ts";
import { toggleColors } from "../../../../support/parts/side-panel/header.ts";
import { sitePanel } from "../../../../support/parts/site-panel/browser.ts";
import {
  PHONE_VIEWPORT,
  reduceMotion,
  settled,
  setViewport,
} from "../../../../support/stable/browser.ts";

const GRIMOIRES_LINK = "Grimoires";

describe("a drawer's header on a touch screen", () => {
  test("tapping the header closes the drawer without hover", {
    tags: ["visual-pointer"],
  }, async () => {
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
