import type { JSX } from "react";
import { beforeEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { grimoirePanel } from "#tests/runners/vitest/browser/shared/parts/grimoire-panel/browser.ts";
import {
  boxOf,
  boxOfNow,
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  reduceMotion,
  setViewport,
  tabForward,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import { GrimoireSidePanel } from "@/components/features/grimoires/grimoire-side-panel.tsx";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import { HeaderPanelProvider } from "@/components/features/site/header-panel-control.tsx";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";

vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);
const BESIDE = 8;
const PANEL_TEXT = "Members";
const OVERVIEW_TEXT = "Overview";

const GRIMOIRE_TITLE = "Fox grimoire";
const GRIMOIRE_TRAIL: readonly Breadcrumb[] = [{ label: GRIMOIRE_TITLE }];

const GRIMOIRE_PANEL_LABELS = {
  label: "Grimoire panel",
  expand: "Open grimoire panel",
  collapse: "Close grimoire panel",
};

const VISITOR_PANEL: JSX.Element = (
  <SitePanel links={<SiteLinks signedIn={false} />} />
);

function grimoireFrame(): JSX.Element {
  return (
    <HeaderPanelProvider>
      <PageHeader
        panel={VISITOR_PANEL}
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
    </HeaderPanelProvider>
  );
}

function timerFrame(): JSX.Element {
  return (
    <HeaderPanelProvider>
      <PageHeader
        panel={VISITOR_PANEL}
        trail={<TrailBand items={GRIMOIRE_TRAIL} />}
      />
      {inPageFrame(<p>{OVERVIEW_TEXT}</p>)}
    </HeaderPanelProvider>
  );
}

describe("a side panel", () => {
  test("on a laptop, the page slides back into the space of a closing Timer panel", async () => {
    await reduceMotion("no-preference");
    await setViewport(LAPTOP_VIEWPORT);
    await render(timerFrame());
    const content = page.getByRole("main");
    await page.getByRole(...named("button", TIMER_COPY.openPanel)).click();
    const close = page.getByRole(...named("button", TIMER_COPY.closePanel));

    await expect.element(close).toBeVisible();

    await boxOf(content);
    const sliding: string[] = [];
    function noteSlide(event: TransitionEvent): void {
      sliding.push(event.propertyName);
    }
    document.addEventListener("transitionrun", noteSlide);
    onTestFinished(() => {
      document.removeEventListener("transitionrun", noteSlide);
    });
    await close.click();

    await expect.element(close).not.toBeInTheDocument();

    await boxOf(content);

    expect(sliding).toContain("padding-right");
  });

  describe("the grimoire panel's drawer on a phone", () => {
    beforeEach(async () => {
      await reduceMotion();
      await setViewport(PHONE_VIEWPORT);
      await render(grimoireFrame());
    });

    test("wraps keyboard focus and returns it to the opening tab on Escape", async () => {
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

    test("closes when the user taps beside it", async () => {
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
