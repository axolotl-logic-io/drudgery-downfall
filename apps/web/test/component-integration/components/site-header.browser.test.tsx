import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
// The pinned page header and its site panel in Chromium, WebKit and Firefox.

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
  listQuickAddGrimoires,
  saveQuickAdd,
} from "@/actions/passages/quick-add-actions.ts";
import { QuickAdd } from "@/client/features/quick-add/quick-add.tsx";
import {
  AccountLinks,
  PageHeader,
} from "@/client/features/site/page-header.tsx";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import { TrailBand } from "@/server/views/site/trail-band.tsx";
import type { Breadcrumb } from "@/shared/presentation/breadcrumb.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import {
  closeButton,
  closePanel,
  panelButton,
  sitePanel,
} from "../../support/parts/site-panel/browser.ts";
import {
  boxOfNow,
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  reduceMotion,
  setViewport,
} from "../../support/stable/browser.ts";
import { named } from "../../support/stable/named.ts";
import {
  installThemeFonts,
  loadFonts,
} from "../themes/theme-fonts-test-kit.ts";
import { applyTheme } from "../themes/theme-test-kit.ts";
import { usePathname, useSearchParams } from "./router-test-kit.ts";

// SignedInHeader reads the session and reports experience gains.
vi.mock(
  import("@/server/writes/experience/experience-store.ts"),
  () => import("../experience/experience-store-test-kit.ts"),
);
vi.mock(
  import("@/server/reads/experience/experience-reads.ts"),
  () => import("../experience/experience-reads-test-kit.ts"),
);
vi.mock(
  import("@/server/auth/current-user.ts"),
  () => import("../auth/current-user-test-kit.ts"),
);

// The panel of a signed-in user.
function signedInPanel(): JSX.Element {
  return (
    <SitePanel
      links={
        <AccountLinks
          quickAdd={
            <QuickAdd
              loadAction={listQuickAddGrimoires}
              saveAction={saveQuickAdd}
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

vi.mock(import("next/navigation"), () => import("./router-test-kit.ts"));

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
      panelButton().element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(sitePanel()).toBeVisible();
      expect(sitePanel().element().matches(":modal"), "a modal drawer").toBe(
        true,
      );
      expect(closeButton().element()).toHaveAttribute("aria-expanded", "true");
      await expect.element(closeButton()).toHaveFocus();

      await closePanel();

      await expect
        .element(panelButton())
        .toHaveAttribute("aria-expanded", "false");
      expect(panelButton().element()).toHaveFocus();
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
          { label: "Our quest", href: "/grimoires/quest" },
          { label: "Members" },
        ]),
      );
      await loadFonts();
      const links = trailNavigation().getByRole("link").all();
      const heading = boxOfNow(pageHeading());

      expect(
        boxOfNow(panelButton()).top,
        "the panel's button is alongside the breadcrumb heading",
      ).toBeLessThanOrEqual(heading.bottom);
      expect(boxOfNow(panelButton()).bottom).toBeGreaterThanOrEqual(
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
