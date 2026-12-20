import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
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
import { CREDITS_COPY } from "@/shared/presentation/copy/credits.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/shared/presentation/copy/grimoire-members.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { PROFILE_COPY } from "@/shared/presentation/copy/profile.ts";
import { SETTINGS_COPY } from "@/shared/presentation/copy/settings.ts";
import { SITE_COPY, SITE_PANEL_COPY } from "@/shared/presentation/copy/site.ts";
import { THEME_COPY } from "@/shared/presentation/copy/theme.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { WORKSPACES_COPY } from "@/shared/presentation/copy/workspaces.ts";
import {
  closeButton,
  closePanel,
  openPanel,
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

// The site panel's links, in their groups and order, by their names.
const PLACES = [
  HOME_COPY.headerLink,
  LIBRARY_COPY.name,
  TIMER_COPY.panelLink,
  FIGHTS_COPY.badlands,
] as const;
const YOU = [PROFILE_COPY.headerLink, SETTINGS_COPY.headerLink] as const;

// The names of the links in the panel's list labelled label, in order.
function linkNames(label: string): readonly string[] {
  return page
    .getByRole(...named("list", label))
    .getByRole("link")
    .elements()
    .map((link) => link.textContent);
}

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
const GRIMOIRES: Breadcrumb = { label: LIBRARY_COPY.name, href: "/library" };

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
    test("groups Places apart from Profile and Settings, above the appearance choices and Credits", {
      tags: ["discoverability"],
    }, async () => {
      await renderSignedIn();
      await openPanel();

      expect(linkNames(SITE_PANEL_COPY.placesLabel)).toStrictEqual(PLACES);
      expect(linkNames(SITE_PANEL_COPY.youLabel)).toStrictEqual(YOU);
      expect(
        page.getByText(WORKSPACES_COPY.appearance, { exact: true }).elements(),
      ).toHaveLength(0);
      await expect
        .element(page.getByRole(...named("group", THEME_COPY.label)))
        .toBeVisible();
      expect(
        page.getByRole("dialog").getByRole("link").elements().at(-1),
        "Credits ends the panel",
      ).toHaveProperty("textContent", CREDITS_COPY.panelLink);
    });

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

      expect(links.map((link) => link.element().textContent)).toStrictEqual([
        LIBRARY_COPY.name,
        "Our quest",
      ]);
      await expect
        .element(pageHeading())
        .toHaveTextContent(GRIMOIRE_MEMBERS_COPY.heading);
      expect(
        page.getByRole("heading", { level: 1 }).elements(),
        "one heading",
      ).toHaveLength(1);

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
