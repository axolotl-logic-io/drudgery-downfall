import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
// The pinned page header and its site panel.

import type { JSX } from "react";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  listQuickAddGrimoiresAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { ExportPage } from "@/components/features/essays/export-page.tsx";
import { QuickAdd } from "@/components/features/quick-add/quick-add.tsx";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { CREDITS_COPY } from "@/copy/features/site/credits.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import { quickAdd } from "../../../../support/parts/quick-add/browser.ts";
import { sitePanel } from "../../../../support/parts/site-panel/browser.ts";
import {
  usePathname,
  useSearchParams,
} from "../../../../support/router-test-kit.ts";
import {
  boxOfNow,
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  reduceMotion,
  setViewport,
  tabForward,
} from "../../../../support/stable/browser.ts";
import { named } from "../../../../support/stable/named.ts";
import { inPageFrame } from "../../../app/page-frame-test-kit.tsx";
import {
  installThemeFonts,
  loadFonts,
} from "../../../themes/theme-fonts-test-kit.ts";
import { applyTheme } from "../../../themes/theme-test-kit.ts";

// SignedInHeader reads the session and reports experience gains.
vi.mock(
  import("@/server/features/experience/experience-reads.ts"),
  () => import("../../../experience/experience-reads-test-kit.ts"),
);
vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("../../../accounts/current-user-test-kit.ts"),
);

// The panel of a signed-in user.
function signedInPanel(): JSX.Element {
  return (
    <SitePanel
      links={
        <SiteLinks
          signedIn={true}
          quickAdd={
            <QuickAdd
              loadAction={listQuickAddGrimoiresAction}
              saveAction={saveQuickAddAction}
            />
          }
        />
      }
    />
  );
}

function renderSignedIn(): ReturnType<typeof render> {
  return render(<PageHeader panel={signedInPanel()} />);
}
const GRIMOIRES: Breadcrumb = {
  label: GRIMOIRES_PAGE_COPY.name,
  href: "/grimoires",
};

// The signed-in header with the trail band of items, as the @header slot
// renders it.
function bandedHeader(items: readonly Breadcrumb[]): JSX.Element {
  return (
    <PageHeader panel={signedInPanel()} trail={<TrailBand items={items} />} />
  );
}

function trailNavigation(): Locator {
  return page.getByRole(...named("navigation", SITE_COPY.breadcrumbs));
}

function pageHeading(): Locator {
  return page.getByRole("heading", { level: 1 });
}

vi.mock(
  import("next/navigation"),
  () => import("../../../../support/router-test-kit.ts"),
);

describe("site header", () => {
  beforeAll(async () => {
    // The layout assertions measure the drawer at rest.
    await reduceMotion();
    installThemeFonts();
  });

  beforeEach(() => {
    applyTheme();
    usePathname.mockReset();
    useSearchParams.mockReset();
  });

  afterEach(async () => {
    await setViewport(LAPTOP_VIEWPORT);
  });

  describe("the site panel", () => {
    test("on a phone, opens as a drawer from the keyboard, and Escape closes it and returns focus to its button", {
      tags: ["keyboard-focus"],
    }, async () => {
      await setViewport(PHONE_VIEWPORT);
      await renderSignedIn();
      sitePanel.trigger().element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(sitePanel.dialog()).toBeVisible();
      expect(
        sitePanel.dialog().element().matches(":modal"),
        "a modal drawer",
      ).toBe(true);
      expect(sitePanel.closeButton().element()).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      await expect.element(sitePanel.closeButton()).toHaveFocus();

      await sitePanel.close();

      await expect
        .element(sitePanel.trigger())
        .toHaveAttribute("aria-expanded", "false");
      expect(sitePanel.trigger().element()).toHaveFocus();
    });

    describe("docked over the page", () => {
      beforeEach(async () => {
        await setViewport({ width: 1280, height: 800 });
      });

      async function openFromKeyboard(): Promise<void> {
        sitePanel.trigger().element().focus();
        await userEvent.keyboard("{Enter}");
      }

      function focusLastControl(): void {
        sitePanel
          .dialog()
          .getByRole(...named("link", CREDITS_COPY.panelLink))
          .element()
          .focus();
      }

      test("closes when Tab leaves it, so it covers no focused control", {
        tags: ["keyboard-focus"],
      }, async () => {
        await render(
          <>
            <PageHeader panel={signedInPanel()} />
            {inPageFrame(
              <ExportPage
                essay={{
                  title: "River towns",
                  body: [],
                  omitted: [],
                  worksCited: [],
                }}
              />,
              true,
            )}
          </>,
        );
        const headings = page.getByRole(
          ...named("switch", ESSAY_COPY.sectionHeadings),
        );
        await openFromKeyboard();

        await expect.element(sitePanel.closeButton()).toHaveFocus();

        const { left, top, width, height } = boxOfNow(headings);
        const [x, y] = [left + width / 2, top + height / 2];

        expect(
          sitePanel
            .dialog()
            .element()
            .contains(document.elementFromPoint(x, y)),
          "the open panel covers the switch",
        ).toBe(true);

        focusLastControl();
        // Past the Timer panel's button and the export formats.
        await tabForward();
        await tabForward();
        await tabForward();

        await expect.element(headings).toHaveFocus();
        await expect.element(sitePanel.dialog()).not.toBeInTheDocument();
        expect(document.elementFromPoint(x, y)).toBe(headings.element());
        expect(headings.element()).toHaveFocus();
      });

      test("gives back the breadcrumbs' room when Tab reaches one", {
        tags: ["keyboard-focus"],
      }, async () => {
        await render(bandedHeader([GRIMOIRES, { label: "Our grimoire" }]));
        const breadcrumb = trailNavigation().getByRole("link");
        const { left } = boxOfNow(breadcrumb);
        await openFromKeyboard();

        await expect.element(sitePanel.closeButton()).toHaveFocus();

        expect(boxOfNow(breadcrumb).left).toBeGreaterThan(left);

        focusLastControl();
        await tabForward();

        await expect.element(breadcrumb).toHaveFocus();
        await expect.element(sitePanel.dialog()).not.toBeInTheDocument();
        expect(boxOfNow(breadcrumb).left).toBe(left);
      });

      test("keeps the breadcrumbs' room when one is pressed, until its page shows", {
        tags: ["navigation-context"],
      }, async () => {
        // Notes what the press lands on, and stays on this page.
        let followed: EventTarget | null = null;
        function stay(event: MouseEvent): void {
          followed = event.target;
          event.preventDefault();
        }
        await render(bandedHeader([GRIMOIRES, { label: "Our grimoire" }]));
        const breadcrumb = trailNavigation().getByRole("link");
        await openFromKeyboard();

        await expect.element(sitePanel.closeButton()).toHaveFocus();

        const { left } = boxOfNow(breadcrumb);
        document.addEventListener("click", stay, { capture: true, once: true });
        await breadcrumb.click();

        expect(followed).toBe(breadcrumb.element());
        await expect.element(sitePanel.dialog()).not.toBeInTheDocument();
        expect(boxOfNow(breadcrumb).left).toBe(left);
      });

      test("stays open behind Quick Add, which returns focus to it", {
        tags: ["keyboard-focus"],
      }, async () => {
        vi.mocked(listQuickAddGrimoiresAction).mockResolvedValueOnce({
          kind: "saved",
          grimoires: [],
        });
        await renderSignedIn();
        await openFromKeyboard();

        await expect.element(sitePanel.closeButton()).toHaveFocus();

        await tabForward();

        await expect.element(quickAdd.trigger()).toHaveFocus();

        await userEvent.keyboard("{Enter}");

        await expect.element(quickAdd.dialog()).toBeVisible();

        await tabForward();
        await userEvent.keyboard("{Escape}");

        await expect.element(quickAdd.dialog()).not.toBeInTheDocument();
        await expect.element(quickAdd.trigger()).toHaveFocus();
        await expect.element(sitePanel.dialog()).toBeVisible();
      });
    });
  });

  describe("the trail band", () => {
    test("leads the parent links into the page's one heading", {
      tags: ["discoverability"],
    }, async () => {
      applyTheme();
      await setViewport(LAPTOP_VIEWPORT);
      await render(
        bandedHeader([
          GRIMOIRES,
          { label: "Our grimoire", href: "/grimoires/grimoire" },
          { label: "Members" },
        ]),
      );
      await loadFonts();
      const links = trailNavigation().getByRole("link").all();
      const heading = boxOfNow(pageHeading());

      expect(
        boxOfNow(sitePanel.trigger()).top,
        "the panel's button is alongside the breadcrumb heading",
      ).toBeLessThanOrEqual(heading.bottom);
      expect(boxOfNow(sitePanel.trigger()).bottom).toBeGreaterThanOrEqual(
        heading.top,
      );

      for (const link of links) {
        const bounds = boxOfNow(link);

        expect(bounds.right, "parents lead into the heading").toBeLessThan(
          heading.left,
        );
        expect(
          Math.abs(bounds.bottom - heading.bottom),
          "on the heading's line",
        ).toBeLessThan(heading.height);
      }
    });
  });
});
