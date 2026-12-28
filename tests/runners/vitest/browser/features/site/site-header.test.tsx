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
  listQuickAddGrimoiresAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { QuickAdd } from "@/client/features/quick-add/quick-add.tsx";
import type { Breadcrumb } from "@/client/features/site/breadcrumb.ts";
import { PageHeader, SiteLinks } from "@/client/features/site/page-header.tsx";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import { TrailBand } from "@/client/features/site/trail-band.tsx";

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
const HOME: Breadcrumb = { label: t("home.heading"), href: "/" };
const GRIMOIRES: Breadcrumb = {
  label: t("grimoiresPage.name"),
  href: "/grimoires",
};

function bandedHeader(items: readonly Breadcrumb[]): JSX.Element {
  return (
    <PageHeader panel={signedInPanel()} trail={<TrailBand items={items} />} />
  );
}

function trailNavigation(): Locator {
  return page.getByRole(...named("navigation", t("site.breadcrumbs")));
}

function pageHeading(): Locator {
  return page.getByRole("heading", { level: 1 });
}

const ON_THE_PAGE = "On the page";

describe("site header", () => {
  beforeEach(async () => {
    await reduceMotion();
    await setViewport(LAPTOP_VIEWPORT);
  });

  describe("the site panel", () => {
    test.for([
      { isPrioritizeOn: false, links: 0 },
      { isPrioritizeOn: true, links: 1 },
    ])(
      "has $links Prioritize links when the flag is $isPrioritizeOn",
      async ({ isPrioritizeOn, links }) => {
        await render(
          <PageHeader
            panel={
              <SitePanel
                links={
                  <SiteLinks signedIn={true} isPrioritizeOn={isPrioritizeOn} />
                }
              />
            }
          />,
        );
        await sitePanel.open();

        await expect
          .element(
            sitePanel
              .dialog()
              .getByRole(...named("link", t("settings.heading"))),
          )
          .toBeVisible();
        expect(
          sitePanel
            .dialog()
            .getByRole(...named("link", t("priorities.heading")))
            .elements(),
        ).toHaveLength(links);
      },
    );

    test("on a phone, opens as a drawer from the keyboard, and Escape closes it and returns focus to its button", async () => {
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
          sitePanel
            .dialog()
            .element()
            .contains(document.elementFromPoint(x, y)),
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

      test("gives back the breadcrumbs' room when Tab reaches one", async () => {
        await render(bandedHeader([GRIMOIRES, { label: "Our grimoire" }]));
        const breadcrumb = trailNavigation().getByRole("link");
        const { left } = boxOfNow(breadcrumb);
        await openFromKeyboard();

        await expect.element(sitePanel.closeButton()).toHaveFocus();

        expect(boxOfNow(breadcrumb).left).toBeGreaterThan(left);

        focusLastControl();
        await userEvent.tab();

        await expect.element(breadcrumb).toHaveFocus();
        await expect.element(sitePanel.dialog()).not.toBeInTheDocument();
        expect(boxOfNow(breadcrumb).left).toBe(left);
      });

      test("keeps the breadcrumbs' room when one is pressed, until its page shows", async () => {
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

      test("stays open behind Quick Add, which returns focus to it", async () => {
        vi.mocked(listQuickAddGrimoiresAction).mockResolvedValueOnce({
          kind: "saved",
          grimoires: [],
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
        bandedHeader([
          GRIMOIRES,
          { label: "Our grimoire", href: "/grimoires/grimoire" },
          { label: "Members" },
        ]),
      );

      expect(trailNavigation().getByRole("link").elements()).toHaveLength(2);
      expect(pageHeading().elements()).toHaveLength(1);
      expect(
        trailNavigation()
          .element()
          .compareDocumentPosition(pageHeading().element()),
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
            GRIMOIRES,
            { label: "The history of the delta", href: "/grimoires/grimoire" },
            {
              label: "Rivers Remembered",
              href: "/grimoires/grimoire?section=1",
            },
            { label: t("essay.paragraphHeading") },
          ]),
        );
        await document.fonts.ready;
        const heading = pageHeading().element();
        const { height } = heading.getBoundingClientRect();

        expect(trailNavigation().getByRole("link").elements()).toHaveLength(2);
        expect(
          Math.round(
            height / Number.parseFloat(getComputedStyle(heading).lineHeight),
          ),
        ).toBe(1);
      },
    );
  });
});
