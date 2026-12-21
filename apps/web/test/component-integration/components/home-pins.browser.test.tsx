// "use_case_home_pins": Home's pinned widgets as cards, over the All
// widgets table that pins and unpins them.

import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeHomePinAction } from "@/actions/home/home-pin-actions.ts";
import { HomePins } from "@/client/features/home/home-pins.tsx";
import {
  HOME_WIDGET,
  type HomePin,
  type HomeWidget,
} from "@/shared/domain/home/home-pins.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import type { HomeWidgetView } from "@/shared/presentation/home/home-widget-view.ts";
import { holdAction } from "../../support/hold-action-test-kit.ts";
import {
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  settled,
  setViewport,
} from "../../support/stable/browser.ts";
import { named } from "../../support/stable/named.ts";
import { inPageFrame } from "../app/page-frame-test-kit.tsx";

const VITALS: string = HOME_COPY.widgets.vitals.name;
const FIGHT: string = HOME_COPY.widgets.fight.name;
const ACTIVITIES: string = HOME_COPY.widgets.activities.name;
const MONTHLY: string = HOME_COPY.widgets.monthly.name;

// Each widget's card body names it, and it holds two of whatever it shows.
function widget(id: HomeWidget): HomeWidgetView {
  return { body: <p>{`${id} body`}</p>, size: "2 things" };
}

const WIDGETS: Readonly<Record<HomeWidget, HomeWidgetView>> = {
  vitals: widget("vitals"),
  fight: widget("fight"),
  activities: widget("activities"),
  daily: widget("daily"),
  weekly: widget("weekly"),
  monthly: widget("monthly"),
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

describe("use_case_home_pins", () => {
  test("starts empty and pins Vitals, Fight, and Today's activities from All widgets", async () => {
    const pinVitals = holdAction(vi.mocked(changeHomePinAction));
    const pinFight = holdAction(vi.mocked(changeHomePinAction));
    const pinActivities = holdAction(vi.mocked(changeHomePinAction));
    await renderPins([]);

    await expect.element(pinned().getByText(HOME_COPY.noPins)).toBeVisible();
    await expect
      .element(pinned().getByText(HOME_COPY.widgetCount(0)))
      .toBeVisible();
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
      .getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.pin(ACTIVITIES)))
      .click();

    await expect(pinActivities.called).resolves.toStrictEqual([
      { kind: "pin", id: "activities", pinned: true },
    ]);
    await expect
      .element(
        pinned()
          .getByRole(...named("region", ACTIVITIES))
          .getByText("activities body"),
      )
      .toBeVisible();

    pinVitals.answer({ ok: true });
    pinFight.answer({ ok: true });
    pinActivities.answer({ ok: true });
  });

  test("wraps a card's name and detail between words on a phone", async () => {
    await setViewport(PHONE_VIEWPORT);
    try {
      await renderPins([{ id: "monthly", row: null }]);
      const card = pinned().getByRole(...named("region", MONTHLY));
      const name = await card
        .getByRole(...named("heading", MONTHLY))
        .findElement();
      const { starts } = CADENCE_COPY.words("monthly");
      const detail = await card.getByText(starts).findElement();
      await settled();

      expect(lineCount(name)).toBeLessThanOrEqual(wordCount(MONTHLY));
      expect(lineCount(detail)).toBeLessThanOrEqual(wordCount(starts));
    } finally {
      await setViewport(LAPTOP_VIEWPORT);
    }
  });
});
