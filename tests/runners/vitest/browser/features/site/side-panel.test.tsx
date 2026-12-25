import type { JSX } from "react";
import { beforeEach, describe, expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { essayPanel } from "#tests/runners/vitest/browser/shared/parts/essay-panel/browser.ts";
import {
  boxOf,
  boxOfNow,
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  reduceMotion,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { samplePassageId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { EssayPanel } from "@/components/features/essays/essay-panel.tsx";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import { HeaderPanelProvider } from "@/components/features/site/header-panel-control.tsx";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";

const OVERVIEW_TEXT = "Overview";

const GRIMOIRE_TITLE = "Fox grimoire";
const GRIMOIRE_TRAIL: readonly Breadcrumb[] = [{ label: GRIMOIRE_TITLE }];

const ESSAY = {
  address: { grimoireId: FOX_GRIMOIRE.id, essayId: samplePassageId() },
  view: {
    count: 0,
    wordGoal: null,
    paragraphCount: 0,
    days: [],
    today: "2026-11-18",
  },
  notes: [],
};

const VISITOR_PANEL: JSX.Element = (
  <SitePanel links={<SiteLinks signedIn={false} />} />
);

function essayFrame(): JSX.Element {
  return (
    <HeaderPanelProvider>
      <PageHeader
        panel={VISITOR_PANEL}
        showTimerPanel={false}
        trail={<TrailBand items={GRIMOIRE_TRAIL} />}
      />
      {inPageFrame(
        <EssayPanel {...ESSAY}>
          <p>{OVERVIEW_TEXT}</p>
        </EssayPanel>,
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

  describe("the Essay panel's drawer on a phone", () => {
    beforeEach(async () => {
      await reduceMotion();
      await setViewport(PHONE_VIEWPORT);
      await render(essayFrame());
    });

    test("wraps keyboard focus and returns it to the opening tab on Escape", async () => {
      await essayPanel.open();
      const close = essayPanel.closeButton();
      const last = essayPanel
        .dialog()
        .getByRole(...named("link", ESSAY_COPY.export));

      await expect.element(close).toHaveFocus();

      await userEvent.tab({ shift: true });

      await expect.element(last).toHaveFocus();

      await userEvent.tab();

      await expect.element(close).toHaveFocus();

      await userEvent.keyboard("{Escape}");

      await expect.element(essayPanel.trigger()).toHaveFocus();
    });

    test("closes when the user taps beside it", async () => {
      await essayPanel.open();
      const panel = essayPanel.dialog();
      const bounds = boxOfNow(panel);
      await userEvent.click(page.elementLocator(document.documentElement), {
        force: true,
        position: {
          x: bounds.left - 8,
          y: bounds.top + bounds.height / 2,
        },
      });

      await expect.element(panel).not.toBeInTheDocument();
      await expect.element(essayPanel.trigger()).toHaveFocus();
    });
  });
});
