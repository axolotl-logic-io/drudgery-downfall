import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { GrimoireSidePanel } from "@/components/features/grimoires/grimoire-side-panel.tsx";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import { HeaderPanel } from "@/components/features/site/header-panel-control.tsx";
import { PageHeader } from "@/components/features/site/page-header.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { grimoirePanel } from "../../support/parts/grimoire-panel/browser.ts";
import {
  boxOfNow,
  PHONE_VIEWPORT,
  reduceMotion,
  setViewport,
  tabForward,
} from "../../support/stable/browser.ts";
import { named } from "../../support/stable/named.ts";
import { inPageFrame } from "../app/page-frame-test-kit.tsx";
import { applyTheme } from "../themes/theme-test-kit.ts";

vi.mock(import("next/navigation"), () => import("./router-test-kit.ts"));
const BESIDE = 8;
const PANEL_TEXT = "Members";
const OVERVIEW_TEXT = "Overview";

const GRIMOIRE_TITLE = "Fox quest";
const GRIMOIRE_TRAIL: readonly Breadcrumb[] = [{ label: GRIMOIRE_TITLE }];

const GRIMOIRE_PANEL_LABELS = {
  label: "Grimoire panel",
  expand: "Open grimoire panel",
  collapse: "Close grimoire panel",
};

function grimoireFrame(): JSX.Element {
  return (
    <HeaderPanel>
      <PageHeader
        showTimerPanel={false}
        trail={<TrailBand items={GRIMOIRE_TRAIL} />}
      />
      {inPageFrame(
        <GrimoireSidePanel
          labels={GRIMOIRE_PANEL_LABELS}
          panel={<a href="/grimoires">{PANEL_TEXT}</a>}
        >
          <p>{OVERVIEW_TEXT}</p>
        </GrimoireSidePanel>,
      )}
    </HeaderPanel>
  );
}

describe("side panel slide", () => {
  beforeEach(() => {
    applyTheme();
  });

  describe("use_case_use_on_phone: quest panel drawer", () => {
    beforeEach(async () => {
      await reduceMotion();
      await setViewport(PHONE_VIEWPORT);
      await render(grimoireFrame());
    });

    test("wraps keyboard focus and returns it to the opening tab on Escape", {
      tags: ["keyboard-focus"],
    }, async () => {
      await grimoirePanel.open();
      const close = grimoirePanel.closeButton(GRIMOIRE_PANEL_LABELS.collapse);
      const members = grimoirePanel
        .dialog(GRIMOIRE_PANEL_LABELS.label)
        .getByRole(...named("link", PANEL_TEXT));

      await expect.element(close).toHaveFocus();

      await tabForward();

      await expect.element(members).toHaveFocus();

      await tabForward();

      await expect.element(close).toHaveFocus();

      await userEvent.keyboard("{Escape}");

      await expect
        .element(grimoirePanel.trigger(GRIMOIRE_PANEL_LABELS.expand))
        .toHaveFocus();
    });

    test("closes when the user taps beside it", {
      tags: ["visual-pointer"],
    }, async () => {
      await grimoirePanel.open();
      const panel = grimoirePanel.dialog(GRIMOIRE_PANEL_LABELS.label);
      const bounds = boxOfNow(panel);
      // Below the drawer's tab, which stands beside its top edge.
      await userEvent.click(page.elementLocator(document.documentElement), {
        force: true,
        position: {
          x: bounds.left - BESIDE,
          y: bounds.top + bounds.height / 2,
        },
      });

      await expect.element(panel).not.toBeInTheDocument();
      await expect
        .element(grimoirePanel.trigger(GRIMOIRE_PANEL_LABELS.expand))
        .toHaveFocus();
    });
  });
});
