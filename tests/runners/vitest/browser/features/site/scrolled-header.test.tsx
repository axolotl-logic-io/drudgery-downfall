import type { JSX } from "react";
import { beforeEach, describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  boxOf,
  boxOfNow,
  click,
  LAPTOP_VIEWPORT,
  nextRenderingUpdate,
  PHONE_VIEWPORT,
  reduceMotion,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { HeaderPanelProvider } from "@/web/features/site/header-panel-control.tsx";
import { PageHeader, SiteLinks } from "@/web/features/site/page-header.tsx";
import { SitePanel } from "@/web/features/site/site-panel.tsx";
import { TrailBand } from "@/web/features/site/trail-band.tsx";

const ON_THE_PAGE = "On the page";
const PLACE_ID = "place";
const TALL_TITLE =
  "How plant collectors in the provinces wrote to the herbariums of the cities, and what their letters to each other leave out";
const FAR_DOWN = 600;
const PARTLY = 10;
const VIEWPORTS = [
  { width: "a laptop", viewport: LAPTOP_VIEWPORT },
  { width: "a phone", viewport: PHONE_VIEWPORT },
  { width: "the narrowest phone", viewport: NARROWEST_VIEWPORT },
];
const PANELS = [
  { panel: "site", expand: t("sitePanel.title"), collapse: t("sitePanel.close") },
  { panel: "Timer", expand: t("timer.openPanel"), collapse: t("timer.closePanel") },
];

function longPage(title: string): JSX.Element {
  return (
    <HeaderPanelProvider>
      <PageHeader
        panel={<SitePanel links={<SiteLinks signedIn={false} />} />}
        trail={<TrailBand items={[{ label: title }]} />}
      />
      {inPageFrame(
        <div style={{ paddingBlock: "1000px" }}>
          <button id={PLACE_ID} style={{ width: "100%" }} type="button">
            {ON_THE_PAGE}
          </button>
        </div>,
      )}
    </HeaderPanelProvider>
  );
}

function bar(): HTMLElement {
  const element = document.querySelector("[data-trail-band]");
  requireTestCondition(element instanceof HTMLElement, "The header has a bar");
  return element;
}

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

async function scrollTo(top: number): Promise<void> {
  window.scrollTo(0, top);
  await nextRenderingUpdate();
}

/** Clicks it where it is. The browser's own click would first scroll all of it into view. */
function clickInPlace(target: Locator): void {
  const element = target.element();
  requireTestCondition(element instanceof HTMLElement, "The target can be clicked");
  element.click();
}

describe("the header of a scrolled page", () => {
  beforeEach(async () => {
    await reduceMotion();
  });

  describe.each(VIEWPORTS)("on $width", ({ viewport }) => {
    beforeEach(async () => {
      await setViewport(viewport);
      await render(longPage(TALL_TITLE));
    });

    test("leaves the window with the buttons of its panels", async () => {
      for (const { expand } of PANELS) {
        const { top, height } = boxOfNow(button(expand));

        expect(top).toBe(0);
        expect(height).toBe(bar().offsetHeight);
      }

      await scrollTo(FAR_DOWN);

      expect(boxOfNow(bar()).bottom).toBeLessThanOrEqual(0);
      for (const { expand } of PANELS) {
        expect(boxOfNow(button(expand)).bottom).toBeLessThanOrEqual(0);
      }
    });

    test("comes back when the keyboard reaches a panel's button", async () => {
      await scrollTo(FAR_DOWN);
      button(ON_THE_PAGE).element().focus({ preventScroll: true });
      await userEvent.tab({ shift: true });

      await expect.element(button(t("timer.openPanel"))).toHaveFocus();
      await expect.element(button(t("timer.openPanel"))).toBeInViewport({ ratio: 1 });
    });

    test("leaves the loading line at the top of the window", async () => {
      await scrollTo(FAR_DOWN);

      expect(boxOfNow(page.getByRole("banner").getByRole("status")).top).toBe(0);
    });

    test.each(PANELS)(
      "opens and closes the $panel panel without moving the page, also partly scrolled away",
      async ({ expand, collapse }) => {
        for (const top of [0, PARTLY]) {
          await scrollTo(top);
          const { height } = boxOfNow(button(expand));
          clickInPlace(button(expand));

          await expect.element(button(collapse)).toHaveFocus();

          const close = await boxOf(button(collapse));

          expect([close.top, close.height]).toStrictEqual([0, height]);

          await userEvent.keyboard("{Enter}");

          await expect.element(button(expand)).toHaveFocus();
          expect(window.scrollY).toBe(top);
        }
      },
    );
  });

  describe.each(PANELS)("with the $panel panel open on a laptop", ({ expand, collapse }) => {
    beforeEach(async () => {
      await setViewport(LAPTOP_VIEWPORT);
      await render(longPage(TALL_TITLE));
      await click(button(expand));

      await expect.element(button(collapse)).toHaveFocus();

      await scrollTo(FAR_DOWN);
    });

    test("keeps only that panel's button, which closes it without moving the page", async () => {
      for (const other of PANELS.filter((panel) => panel.expand !== expand)) {
        expect(boxOfNow(button(other.expand)).bottom).toBeLessThanOrEqual(0);
      }

      expect(boxOfNow(button(collapse)).top).toBe(0);

      await click(button(collapse));

      await expect.element(button(expand)).toHaveFocus();
      expect(window.scrollY).toBe(FAR_DOWN);
    });

    test("keeps that button when the window gets narrow", async () => {
      await setViewport(PHONE_VIEWPORT);

      await expect.element(button(collapse)).toBeInViewport({ ratio: 1 });

      const { scrollY } = window;
      await click(button(collapse));

      await expect.element(button(expand)).toHaveFocus();
      expect(window.scrollY).toBe(scrollY);
    });

    test("a place on the page lands below that button", async () => {
      document.getElementById(PLACE_ID)?.scrollIntoView();
      await nextRenderingUpdate();

      // The page scrolls by whole pixels, so up to one pixel can be lost.
      expect(boxOfNow(button(ON_THE_PAGE)).top).toBeGreaterThan(
        boxOfNow(button(collapse)).bottom - 1,
      );
    });
  });

  test("a click on the scrolled page closes the site panel and keeps the page there", async () => {
    await setViewport(LAPTOP_VIEWPORT);
    await render(longPage(TALL_TITLE));
    await click(button(t("sitePanel.title")));

    await expect.element(button(t("sitePanel.close"))).toHaveFocus();

    await scrollTo(FAR_DOWN);
    const { width } = boxOfNow(button(ON_THE_PAGE));
    await button(ON_THE_PAGE).click({ position: { x: width - 1, y: 1 } });

    await expect.element(button(t("sitePanel.close"))).not.toBeInTheDocument();
    await expect.element(button(ON_THE_PAGE)).toHaveFocus();
    expect(window.scrollY).toBe(FAR_DOWN);
  });
});
