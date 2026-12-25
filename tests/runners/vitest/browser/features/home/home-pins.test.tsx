import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import {
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  settled,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { HomePins } from "@/components/features/home/home-pins.tsx";
import type { HomeWidgetView } from "@/components/features/home/home-widget-view.ts";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { STREAKS_ID } from "@/components/features/streaks/streaks-id.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import {
  HOME_WIDGET,
  type HomePin,
  type HomeWidget,
} from "@/domain/features/home/home-pins.ts";

const VITALS: string = HOME_COPY.widgets.vitals.name;
const FIGHT: string = HOME_COPY.widgets.fight.name;
const RECURRING: string = HOME_COPY.widgets.recurring.name;

const DETAIL = "2 things";

// Each widget's card body names it, and it holds two of whatever it shows.
function widget(id: HomeWidget): HomeWidgetView {
  return { body: <p>{`${id} body`}</p>, detail: DETAIL };
}

const WIDGETS: Readonly<Record<HomeWidget, HomeWidgetView>> = {
  vitals: widget("vitals"),
  fight: widget("fight"),
  recurring: widget("recurring"),
  inbox: widget("inbox"),
};
// A row for each widget, under the header row.
const TABLE_ROWS: number = HOME_WIDGET.options.length + 1;

async function renderPins(pins: readonly HomePin[]): Promise<void> {
  await render(inPageFrame(<HomePins savedPins={pins} widgets={WIDGETS} />));
}

// The number of lines the text in element takes up.
function lineCount(element: Element): number {
  const tops = new Set<number>();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text !== null; text = walker.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(text);
    for (const { top } of range.getClientRects()) {
      tops.add(Math.round(top));
    }
  }
  return tops.size;
}

// The number of words in text.
function wordCount(text: string): number {
  return text.split(" ").length;
}

function pinned(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("region", HOME_COPY.pinned));
}

function allWidgets(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("region", HOME_COPY.all));
}

describe("the pinned widgets on Home", () => {
  test("starts empty and pins Vitals, Fight, and Recurring tasks from All widgets", async () => {
    const pinVitals = holdAction(vi.mocked(changeHomePinAction));
    const pinFight = holdAction(vi.mocked(changeHomePinAction));
    const pinRecurring = holdAction(vi.mocked(changeHomePinAction));
    await renderPins([]);

    await expect.element(pinned().getByText(HOME_COPY.noPins)).toBeVisible();
    await expect
      .element(allWidgets().getByRole("row"))
      .toHaveLength(TABLE_ROWS);

    await allWidgets()
      .getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.pin(VITALS)))
      .click();

    await expect(pinVitals.called).resolves.toStrictEqual([
      { kind: "pin", id: "vitals", pinned: true },
    ]);
    await expect
      .element(
        pinned()
          .getByRole(...named("region", VITALS))
          .getByText("vitals body"),
      )
      .toBeVisible();

    await allWidgets()
      .getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.pin(FIGHT)))
      .click();

    await expect(pinFight.called).resolves.toStrictEqual([
      { kind: "pin", id: "fight", pinned: true },
    ]);
    await expect
      .element(
        pinned()
          .getByRole(...named("region", FIGHT))
          .getByText("fight body"),
      )
      .toBeVisible();

    await allWidgets()
      .getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.pin(RECURRING)))
      .click();

    await expect(pinRecurring.called).resolves.toStrictEqual([
      { kind: "pin", id: "recurring", pinned: true },
    ]);
    await expect
      .element(
        pinned()
          .getByRole(...named("region", RECURRING))
          .getByText("recurring body"),
      )
      .toBeVisible();

    pinVitals.answer({ kind: "saved" });
    pinFight.answer({ kind: "saved" });
    pinRecurring.answer({ kind: "saved" });
  });

  test("a link to Recurring tasks opens its card, or its row until it is pinned", async () => {
    const anchor = `id="${STREAKS_ID}"`;
    const { rerender } = await render(
      inPageFrame(<HomePins savedPins={[]} widgets={WIDGETS} />),
    );

    await expect
      .element(allWidgets().getByRole("row").filter({ hasText: RECURRING }))
      .toContainHTML(anchor);

    await rerender(
      inPageFrame(
        <HomePins
          savedPins={[
            { id: "vitals", row: null },
            { id: "recurring", row: null },
          ]}
          widgets={WIDGETS}
        />,
      ),
    );

    await expect
      .element(pinned().getByRole(...named("region", RECURRING)))
      .toContainHTML(anchor);
  });

  test("a pin that can't be saved says so and what to do next", async () => {
    vi.mocked(changeHomePinAction).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    await render(
      <NotificationProvider>
        {inPageFrame(<HomePins savedPins={[]} widgets={WIDGETS} />)}
      </NotificationProvider>,
    );

    await allWidgets()
      .getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.pin(VITALS)))
      .click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(HOME_COPY.pinFailed);
    await expect.element(pinned().getByText(HOME_COPY.noPins)).toBeVisible();
  });

  test("wraps a card's name and detail between words on a phone", async () => {
    await setViewport(PHONE_VIEWPORT);
    try {
      await renderPins([{ id: "recurring", row: null }]);
      const card = pinned().getByRole(...named("region", RECURRING));
      const name = await card
        .getByRole(...named("heading", RECURRING))
        .findElement();
      const detail = await card.getByText(DETAIL).findElement();
      await settled();

      expect(lineCount(name)).toBeLessThanOrEqual(wordCount(RECURRING));
      expect(lineCount(detail)).toBeLessThanOrEqual(wordCount(DETAIL));
    } finally {
      await setViewport(LAPTOP_VIEWPORT);
    }
  });
});
