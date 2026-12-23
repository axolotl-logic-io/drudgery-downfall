// Every page on a phone, by the rules of WCAG 2.2, with touch (the
// ui-integration-touch project in vitest.config.mts). At 320 and 390 CSS px
// wide nothing scrolls sideways (1.4.10, Reflow), and every visible control is
// at least 24×24 CSS px (2.5.8, Target Size (Minimum)). A row of tabs stays one
// row, and scrolls sideways inside itself if it must. Each page is checked in
// every theme, because each theme sets its own spacing and fonts, which move
// the sizes. The pages are rendered from fixed data, in their layouts and the
// site's frame (phone-pages-test-kit.tsx), with the site's stylesheet
// (vitest.browser-setup.ts) and the theme's fonts (theme-fonts-test-kit.ts).

import type { JSX } from "react";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  DEFAULT_THEME,
  type Theme,
} from "@/components/features/appearance/themes.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import {
  boxOfNow,
  MINIMUM_TARGET_PX,
  NARROWEST_VIEWPORT,
  settled,
  setViewport,
  type ViewportSize,
} from "../../support/stable/browser.ts";
import {
  installThemeFonts,
  loadFonts,
} from "../themes/theme-fonts-test-kit.ts";
import { applyTheme } from "../themes/theme-test-kit.ts";
import {
  type MeasuredTarget,
  measureTargets,
  pagePassageWidth,
  smallTargets,
} from "../touch-targets-test-kit.ts";
import type { PhonePage } from "./phone-page-test-kit.tsx";
import { PHONE_PAGES } from "./phone-pages-test-kit.tsx";
import { inSiteFrame } from "./site-frame-test-kit.tsx";
import { siteHeaderAt } from "./site-header-test-kit.tsx";

vi.mock(
  import("@/server/features/experience/experience-reads.ts"),
  () => import("../experience/experience-reads-test-kit.ts"),
);

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("../accounts/current-user-test-kit.ts"),
);

// The reads the pages use, whose answers each PHONE_PAGES entry sets.
vi.mock(import("@/server/features/grimoires/grimoire-reads.ts"), () => ({
  getGrimoire: vi.fn(),
}));

vi.mock(import("@/server/features/accounts/sign-in-link-reads.ts"), () => ({
  readSignInLink: vi.fn(),
}));

vi.mock(import("@/server/features/timer/current-timer-reads.ts"), () => ({
  readSharedTimer: vi.fn(),
}));

// A sign-in link's page waits for the request; Grimoires and a grimoire's page
// use the App Router's router.
vi.mock(import("next/server"), () => ({
  connection: (): Promise<void> => Promise.resolve(),
}));
vi.mock(
  import("next/navigation"),
  () => import("../../support/router-test-kit.ts"),
);

// The pages' forms post to Server Actions, which these tests never run.
vi.mock(
  import("@/actions/features/accounts/request-sign-in-link-action.ts"),
  () => ({
    requestSignInLinkAction: vi.fn(),
  }),
);
vi.mock(
  import("@/actions/features/accounts/continue-sign-in-action.ts"),
  () => ({
    continueSignInAction: vi.fn(),
  }),
);
vi.mock(import("@/actions/features/accounts/profile-actions.ts"), () => ({
  setNameAction: vi.fn(),
}));
vi.mock(import("@/actions/features/accounts/settings-actions.ts"), () => ({
  setTimeZoneAction: vi.fn(),
  signOutAction: vi.fn(),
  signOutEverywhereAction: vi.fn(),
}));

// A touch screen's pointer, which the ui-integration-touch project's pages have.
const COARSE_POINTER = "(pointer: coarse)";

// What a page measures on a phone.
interface PhoneMeasures {
  readonly scrollWidth: number;
  // The open dialogs whose content is wider than they are, which scroll
  // sideways inside the page.
  readonly wideDialogs: readonly string[];
  readonly targets: readonly MeasuredTarget[];
  // The rows of tabs whose tabs don't all sit on one line.
  readonly wrappedTabRows: readonly string[];
  // The page's headings of the first level: its one heading.
  readonly pageHeadings: number;
}

// The tab lists that aren't one row by design: the grimoire sidebar's six tabs,
// which wrap so that every one shows in its narrow width.
const WRAPPING_TAB_PASSAGES: ReadonlySet<string> = new Set([
  TIMER_COPY.heading,
]);

function tabRows(): ReturnType<typeof page.getByRole>[] {
  return page
    .getByRole("tablist")
    .all()
    .filter(
      (row) =>
        !WRAPPING_TAB_PASSAGES.has(
          row.element().getAttribute("aria-label") ?? "",
        ),
    );
}

// How many lines boxes sit on: a box starts a new line when its top is at
// or below the bottom of the line before, so tabs staggered a little, as
// ledger tabs not chosen are, still share one line.
function countLines(boxes: readonly DOMRect[]): number {
  let bottom = Number.NEGATIVE_INFINITY;
  const lineStarts = [...boxes]
    .sort((a, b) => a.top - b.top)
    .filter((box) => {
      const isFirstOnLine = Math.round(box.top) >= Math.round(bottom);
      bottom = Math.max(bottom, box.bottom);
      return isFirstOnLine;
    });
  return lineStarts.length;
}

// The names of the rows of tabs whose tabs don't all share one line.
function measureWrappedTabRows(): string[] {
  return tabRows().flatMap((row) => {
    const lines = countLines(
      row
        .getByRole("link", { includeHidden: true })
        .or(row.getByRole("button", { includeHidden: true }))
        .or(row.getByRole("tab", { includeHidden: true }))
        .elements()
        .map((tab) => boxOfNow(tab)),
    );
    if (lines > 1) {
      return [
        `${row.element().getAttribute("aria-label") ?? row.element().tagName}: ${lines}`,
      ];
    }
    return [];
  });
}

// The names of the open dialogs whose content is wider than they are.
function measureWideDialogs(): string[] {
  return page
    .getByRole("dialog")
    .elements()
    .filter((dialog) => dialog.scrollWidth > dialog.clientWidth)
    .map((dialog) => dialog.getAttribute("aria-labelledby") ?? "dialog");
}

// Renders phonePage in theme at viewport, once its content and fonts have
// loaded, and measures it.
async function measureOnPhone(
  phonePage: PhonePage,
  viewport: ViewportSize,
  theme: Theme,
): Promise<PhoneMeasures> {
  applyTheme(theme);
  await setViewport(viewport);
  const content = await phonePage.render();
  let header: JSX.Element | undefined;
  if (phonePage.path !== undefined) {
    header = await siteHeaderAt(phonePage.path, phonePage.section);
  }
  await render(await inSiteFrame(content, header));
  await page.getByRole("heading", { level: 1 }).findElement();
  await settled();
  // Counted before a dialog opens and hides the page behind it.
  const pageHeadings = page
    .getByRole("heading", { level: 1 })
    .elements().length;
  await phonePage.open?.();
  await loadFonts();
  return {
    scrollWidth: pagePassageWidth(),
    wideDialogs: measureWideDialogs(),
    targets: await measureTargets(),
    wrappedTabRows: measureWrappedTabRows(),
    pageHeadings,
  };
}

describe("phone pages", () => {
  beforeAll(installThemeFonts);

  beforeEach(() => {
    document.documentElement.classList.add("h-full");
    document.body.classList.add("flex", "min-h-full", "flex-col");
  });

  // One test per page.
  describe("layout and control sizes", () => {
    test("the pages are on a touch screen", {
      tags: ["visual-pointer"],
    }, () => {
      expect(matchMedia(COARSE_POINTER).matches).toBe(true);
    });

    // The narrowest phone, in the default theme.
    const viewport = NARROWEST_VIEWPORT;
    const phonePages = PHONE_PAGES.map((phonePage) => ({
      phonePage,
      name: phonePage.name,
    }));

    test.for(phonePages)(
      "$name at 320 px",
      {
        tags: ["visual-pointer"],
      },
      async ({ phonePage }) => {
        const {
          scrollWidth,
          wideDialogs,
          targets,
          wrappedTabRows,
          pageHeadings,
        } = await measureOnPhone(phonePage, viewport, DEFAULT_THEME);

        // Compared with the width set, as a phone zooms out to fit
        // content wider than its screen.
        expect(scrollWidth, "no sideways scroll").toBeLessThanOrEqual(
          viewport.width,
        );
        expect(wideDialogs, "no sideways scroll in a dialog").toStrictEqual([]);
        expect(
          wrappedTabRows,
          "tabs follow the approved row layout",
        ).toStrictEqual([]);
        expect(pageHeadings, "one page heading").toBe(1);
        expect(
          smallTargets(targets),
          `every control at least ${MINIMUM_TARGET_PX}×${MINIMUM_TARGET_PX} px`,
        ).toStrictEqual([]);
      },
    );
  });
});
