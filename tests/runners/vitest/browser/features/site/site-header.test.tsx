import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { quickAdd } from "#tests/runners/vitest/browser/shared/parts/quick-add/browser.ts";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  boxOfNow,
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  reduceMotion,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  listQuickAddGoalsAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { GOALS_PATH, MONITOR_PATH, SIGN_IN_PATH } from "@/shared/constants/routes.ts";
import { QuickAdd } from "@/web/features/quick-add/quick-add.tsx";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";
import { PageHeader, SiteLinks } from "@/web/features/site/page-header.tsx";
import { SitePanel } from "@/web/features/site/site-panel.tsx";
import { TrailBand } from "@/web/features/site/trail-band.tsx";

function signedInPanel(): JSX.Element {
  return (
    <SitePanel
      links={
        <SiteLinks
          signedIn={true}
          quickAdd={
            <QuickAdd loadAction={listQuickAddGoalsAction} saveAction={saveQuickAddAction} />
          }
        />
      }
    />
  );
}

function renderSignedIn(): ReturnType<typeof render> {
  return render(<PageHeader panel={signedInPanel()} />);
}
const HOME: Breadcrumb = { label: t("home.heading"), href: "/" };
const GOALS: Breadcrumb = {
  label: t("goalsPage.name"),
  href: "/goals",
};

function bandedHeader(items: readonly Breadcrumb[]): JSX.Element {
  return <PageHeader panel={signedInPanel()} trail={<TrailBand items={items} />} />;
}

function trailNavigation(): Locator {
  return page.getByRole(...named("navigation", t("site.breadcrumbs")));
}

function pageHeading(): Locator {
  return page.getByRole("heading", { level: 1 });
}

const ON_THE_PAGE = "On the page";

/** Plain numbers, because any two browser boxes pass as equal in an assertion. */
function placesOf(parts: readonly Locator[]): readonly (readonly number[])[] {
  return parts.map((part) => {
    const { left, top, width, height } = boxOfNow(part);
    return [left, top, width, height];
  });
}

describe("site header", () => {
  beforeEach(async () => {
    await reduceMotion();
    await setViewport(LAPTOP_VIEWPORT);
  });

  describe("the site panel", () => {
    test("on a phone, opens as a drawer from the keyboard, and Escape closes it and returns focus to its button", async () => {
      await setViewport(PHONE_VIEWPORT);
      await renderSignedIn();
      sitePanel.trigger().element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(sitePanel.dialog()).toBeVisible();
      expect(sitePanel.dialog().element().matches(":modal"), "a modal drawer").toBe(true);
      expect(sitePanel.closeButton().element()).toHaveAttribute("aria-expanded", "true");
      await expect.element(sitePanel.closeButton()).toHaveFocus();

      await sitePanel.close();

      await expect.element(sitePanel.trigger()).toHaveAttribute("aria-expanded", "false");
      expect(sitePanel.trigger().element()).toHaveFocus();
    });

    test("leads to the user's goals, and then to Monitor", async () => {
      await renderSignedIn();
      await sitePanel.open();
      const links = sitePanel.dialog().getByRole("link").elements();
      const addresses = links.map((link) => link.getAttribute("href"));

      expect(addresses[addresses.indexOf(GOALS_PATH) + 1]).toBe(MONITOR_PATH);
      await expect
        .element(sitePanel.dialog().getByRole(...named("link", t("monitor.heading"))))
        .toBeVisible();
    });

    test("gives someone signed out one link, to sign in or sign up", async () => {
      await render(<PageHeader panel={<SitePanel links={<SiteLinks signedIn={false} />} />} />);
      await sitePanel.open();
      const you = sitePanel.dialog().getByRole(...named("list", t("sitePanel.youLabel")));
      const links = you.getByRole("link").elements();

      expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toStrictEqual([
        [t("login.title"), SIGN_IN_PATH],
      ]);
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
          .getByRole(...named("link", t("credits.heading")))
          .element()
          .focus();
      }

      test("closes when Tab leaves it, so it covers no focused control", async () => {
        await render(
          <>
            <PageHeader panel={signedInPanel()} />
            {inPageFrame(
              <button className="self-start" type="button">
                {ON_THE_PAGE}
              </button>,
            )}
          </>,
        );
        const covered = page.getByRole(...named("button", ON_THE_PAGE));
        await openFromKeyboard();

        await expect.element(sitePanel.closeButton()).toHaveFocus();

        const { left, top, width, height } = boxOfNow(covered);
        const [x, y] = [left + width / 2, top + height / 2];

        expect(
          sitePanel.dialog().element().contains(document.elementFromPoint(x, y)),
          "the open panel covers the button",
        ).toBe(true);

        focusLastControl();
        await userEvent.tab();
        await userEvent.tab();

        await expect.element(covered).toHaveFocus();
        await expect.element(sitePanel.dialog()).not.toBeInTheDocument();
        expect(document.elementFromPoint(x, y)).toBe(covered.element());
        expect(covered.element()).toHaveFocus();
      });

      test("lies over the header and the page, and moves nothing in them", async () => {
        await render(
          <>
            {bandedHeader([GOALS, { label: "Our goal" }])}
            {inPageFrame(<p>{ON_THE_PAGE}</p>)}
          </>,
        );
        const breadcrumb = trailNavigation().getByRole("link");
        const parts = [breadcrumb, pageHeading(), page.getByText(ON_THE_PAGE)];
        const closed = placesOf(parts);
        await openFromKeyboard();

        await expect.element(sitePanel.closeButton()).toHaveFocus();

        expect(placesOf(parts)).toStrictEqual(closed);

        const { left, top, width, height } = boxOfNow(breadcrumb);

        expect(
          sitePanel
            .dialog()
            .element()
            .contains(document.elementFromPoint(left + width / 2, top + height / 2)),
          "the open panel covers the breadcrumb",
        ).toBe(true);

        focusLastControl();
        await userEvent.tab();

        await expect.element(breadcrumb).toHaveFocus();
        await expect.element(sitePanel.dialog()).not.toBeInTheDocument();
        expect(placesOf(parts)).toStrictEqual(closed);
      });

      test("stays open behind Quick Add, which returns focus to it", async () => {
        vi.mocked(listQuickAddGoalsAction).mockResolvedValueOnce({
          kind: "saved",
          goals: [],
        });
        await renderSignedIn();
        await openFromKeyboard();

        await expect.element(sitePanel.closeButton()).toHaveFocus();

        await userEvent.tab();

        await expect.element(quickAdd.trigger()).toHaveFocus();

        await userEvent.keyboard("{Enter}");

        await expect.element(quickAdd.dialog()).toBeVisible();

        await userEvent.tab();
        await userEvent.keyboard("{Escape}");

        await expect.element(quickAdd.dialog()).not.toBeInTheDocument();
        await expect.element(quickAdd.trigger()).toHaveFocus();
        await expect.element(sitePanel.dialog()).toBeVisible();
      });
    });
  });

  describe("the trail band", () => {
    test("leads the parent links into the page's one heading", async () => {
      await render(
        bandedHeader([GOALS, { label: "Our goal", href: "/goals/goal" }, { label: "Members" }]),
      );

      expect(trailNavigation().getByRole("link").elements()).toHaveLength(2);
      expect(pageHeading().elements()).toHaveLength(1);
      expect(
        trailNavigation().element().compareDocumentPosition(pageHeading().element()),
        "the links come before the heading, which isn't one of them",
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    test.each([
      { width: "a phone", viewport: PHONE_VIEWPORT },
      { width: "the narrowest phone", viewport: NARROWEST_VIEWPORT },
    ])(
      "on $width, keeps a one-word heading on one line beside its two nearest parents",
      async ({ viewport }) => {
        await setViewport(viewport);
        await render(
          bandedHeader([
            HOME,
            GOALS,
            { label: "The history of the delta", href: "/goals/goal" },
            {
              label: "Rivers Remembered",
              href: "/goals/goal/1",
            },
            { label: t("essay.paragraphHeading") },
          ]),
        );
        await document.fonts.ready;
        const heading = pageHeading().element();
        const { height } = heading.getBoundingClientRect();

        expect(trailNavigation().getByRole("link").elements()).toHaveLength(2);
        expect(Math.round(height / Number.parseFloat(getComputedStyle(heading).lineHeight))).toBe(
          1,
        );
      },
    );

    test.each([
      { width: "a phone", viewport: PHONE_VIEWPORT, shown: [GOALS.label, "Thesis"] },
      { width: "the narrowest phone", viewport: NARROWEST_VIEWPORT, shown: ["Thesis"] },
    ])("on $width, a page of a goal links to $shown", async ({ viewport, shown }) => {
      await setViewport(viewport);
      await render(
        bandedHeader([
          HOME,
          GOALS,
          { label: "Thesis", href: "/goals/goal" },
          { label: t("goalHistory.title") },
        ]),
      );

      const links = trailNavigation().getByRole("link").elements();
      expect(links.map((link) => link.textContent)).toStrictEqual(shown);
    });

    test.each([
      { at: "Goals", trail: [HOME, { label: GOALS.label }], shown: HOME.label },
      { at: "a goal", trail: [HOME, GOALS, { label: "Thesis" }], shown: GOALS.label },
    ])("on the narrowest phone, $at links to $shown", async ({ trail, shown }) => {
      await setViewport(NARROWEST_VIEWPORT);
      await render(bandedHeader(trail));

      const links = trailNavigation().getByRole("link").elements();
      expect(links.map((link) => link.textContent)).toStrictEqual([shown]);
    });

    test.each([
      { width: "a phone", viewport: PHONE_VIEWPORT, links: 1 },
      { width: "the narrowest phone", viewport: NARROWEST_VIEWPORT, links: 0 },
    ])(
      "on $width, shows all of a wide heading beside $links links",
      async ({ viewport, links }) => {
        await setViewport(viewport);
        await render(
          <PageHeader
            gold={185}
            panel={signedInPanel()}
            trail={
              <TrailBand
                items={[
                  HOME,
                  { label: t("fights.heading"), href: "/fight" },
                  { label: t("fights.modes.correspondence.name"), isWide: true },
                ]}
              />
            }
          />,
        );

        await expect.element(pageHeading()).toBeVisible();
        const { scrollHeight, clientHeight } = pageHeading().element();

        // Rounding can make them differ by one pixel.
        expect(scrollHeight - clientHeight).toBeLessThanOrEqual(1);
        expect(trailNavigation().getByRole("link").elements()).toHaveLength(links);
      },
    );
  });
});
