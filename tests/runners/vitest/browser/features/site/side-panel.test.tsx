import type { JSX } from "react";
import { beforeEach, describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { renderHook } from "vitest-browser-react";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { essayPanel } from "#tests/runners/vitest/browser/shared/parts/essay-panel/browser.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  boxOfNow,
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  reduceMotion,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { samplePassageId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { EssayPanel } from "@/web/features/essays/essay-panel.tsx";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";
import { HeaderPanelProvider } from "@/web/features/site/header-panel-control.tsx";
import { PageHeader, SiteLinks } from "@/web/features/site/page-header.tsx";
import { SitePanel } from "@/web/features/site/site-panel.tsx";
import { TrailBand } from "@/web/features/site/trail-band.tsx";
import { FightPanel } from "@/web/features/skirmishes/fight-panel.tsx";
import { PanelTimer } from "@/web/features/timer/panel-timer.tsx";
import { usePanelOpen } from "@/web/shared/use-panel-open.ts";

const OVERVIEW_TEXT = "Overview";
const HOST_TEXT = "Host controls";
const GOLD = 185;
const SLIDE_ENDS_MS = 300;

const GOAL_TITLE = "Fox goal";
const GOAL_TRAIL: readonly Breadcrumb[] = [{ label: GOAL_TITLE }];

const ESSAY = {
  address: { goalId: FOX_GOAL.id, essayId: samplePassageId() },
  view: {
    count: 0,
    wordGoal: null,
    paragraphCount: 0,
    days: [],
    today: "2026-11-18",
  },
  notes: [],
};

const VISITOR_PANEL: JSX.Element = <SitePanel links={<SiteLinks signedIn={false} />} />;

function essayFrame(): JSX.Element {
  return (
    <HeaderPanelProvider>
      <PageHeader
        gold={GOLD}
        panel={VISITOR_PANEL}
        showTimerPanel={false}
        trail={<TrailBand items={GOAL_TRAIL} />}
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
      <PageHeader gold={GOLD} panel={VISITOR_PANEL} trail={<TrailBand items={GOAL_TRAIL} />} />
      {inPageFrame(<p>{OVERVIEW_TEXT}</p>)}
    </HeaderPanelProvider>
  );
}

function fightFrame(): JSX.Element {
  return (
    <HeaderPanelProvider>
      <PageHeader
        gold={GOLD}
        panel={VISITOR_PANEL}
        showTimerPanel={false}
        trail={<TrailBand items={GOAL_TRAIL} />}
      />
      {inPageFrame(
        <FightPanel host={<p>{HOST_TEXT}</p>} timer={<PanelTimer />}>
          <p>{OVERVIEW_TEXT}</p>
        </FightPanel>,
      )}
    </HeaderPanelProvider>
  );
}

const PANELS = [
  {
    panel: "site",
    frame: timerFrame,
    expand: t("sitePanel.title"),
    collapse: t("sitePanel.close"),
  },
  {
    panel: "Timer",
    frame: timerFrame,
    expand: t("timer.openPanel"),
    collapse: t("timer.closePanel"),
  },
  {
    panel: "Essay",
    frame: essayFrame,
    expand: t("essayPanel.open"),
    collapse: t("essayPanel.close"),
  },
  {
    panel: "Fight",
    frame: fightFrame,
    expand: t("skirmish.panel.open"),
    collapse: t("skirmish.panel.close"),
  },
];

type Place = readonly [left: number, top: number, width: number, height: number];

/** Plain numbers, because any two browser boxes pass as equal in an assertion. */
function placeOf(part: Element | Locator): Place {
  const { left, top, width, height } = boxOfNow(part);
  return [left, top, width, height];
}

/** Clicks the target, and notes where everything is in each frame until the slide ends. */
async function framesAfter(
  target: Locator,
  sliding: Locator,
  still: readonly Locator[],
): Promise<{
  readonly places: readonly number[];
  readonly moved: readonly (readonly Place[])[];
}> {
  const slider = sliding.element();
  const parts = still.map((part) => part.element());
  const places: number[] = [];
  const moved: Place[][] = [];
  target.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
  const end = performance.now() + SLIDE_ENDS_MS;
  while (performance.now() < end) {
    await new Promise(requestAnimationFrame);
    if (slider.checkVisibility()) {
      places.push(slider.getBoundingClientRect().left);
    }
    moved.push(parts.map(placeOf));
  }
  return { places, moved };
}

describe("a side panel", () => {
  describe("on a laptop, without reduced motion", () => {
    beforeEach(async () => {
      await reduceMotion("no-preference");
      await setViewport(LAPTOP_VIEWPORT);
    });

    test.each(PANELS)(
      "the $panel panel slides over the header and the page, which stay where they are",
      async ({ frame, expand, collapse }) => {
        await render(frame());
        const openButton = page.getByRole(...named("button", expand));
        const closeButton = page.getByRole(...named("button", collapse, { includeHidden: true }));

        await expect.element(openButton).toBeVisible();

        const gold = page.getByRole("link", { name: String(GOLD), exact: false });
        const still = [
          gold,
          page.getByRole("heading", { level: 1 }),
          page.getByText(OVERVIEW_TEXT),
        ];
        const before = still.map(placeOf);
        const { left: home } = boxOfNow(openButton);
        for (const target of [openButton, closeButton]) {
          const { places, moved } = await framesAfter(target, closeButton, still);

          for (const boxes of moved) {
            expect(boxes).toStrictEqual(before);
          }
          expect(new Set(places).size, "the button slides with its panel").toBeGreaterThan(2);
        }

        await expect.element(openButton).toBeVisible();
        expect(boxOfNow(openButton).left).toBe(home);
      },
    );
  });

  describe.each(PANELS)("the $panel panel, open on a laptop", ({ frame, expand, collapse }) => {
    const openButton = page.getByRole(...named("button", expand));
    const closeButton = page.getByRole(...named("button", collapse));

    beforeEach(async () => {
      await reduceMotion();
      await setViewport(LAPTOP_VIEWPORT);
    });

    test("closes when the user clicks beside it", async () => {
      await render(frame());
      await openButton.click();

      await expect.element(closeButton).toHaveFocus();

      await userEvent.click(page.elementLocator(document.documentElement), {
        force: true,
        position: { x: LAPTOP_VIEWPORT.width / 2, y: LAPTOP_VIEWPORT.height / 2 },
      });

      await expect.element(closeButton).not.toBeInTheDocument();
      await expect.element(openButton).toHaveAttribute("aria-expanded", "false");
    });
  });

  test("closes when the address changes, and stays closed on the way back", async () => {
    const { result, rerender, act } = await renderHook(() => usePanelOpen());
    await act(() => {
      result.current[1](true);
    });

    expect(result.current[0]).toBe(true);

    for (const address of ["/elsewhere", "/"]) {
      usePathname.mockReturnValue(address);
      await rerender();

      expect(result.current[0]).toBe(false);
    }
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
      const last = essayPanel.dialog().getByRole(...named("link", t("essay.export")));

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
