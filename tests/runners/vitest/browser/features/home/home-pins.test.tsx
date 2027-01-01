import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  PHONE_VIEWPORT,
  settled,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { HOME_WIDGET, type HomePin, type HomeWidget } from "@/domain/features/home/home-pins.ts";
import { GOALS_PATH, NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { HomePins } from "@/web/features/home/home-pins.tsx";
import { WidgetHeading } from "@/web/features/pins/widget-heading.tsx";
import type { Widget } from "@/web/features/pins/widget-pins.tsx";

const VITALS = t("home.widgets.vitals.name");
const FIGHT = t("home.widgets.fight.name");
const MENU = t("home.widgets.inbox.name");
const CONSISTENCY = t("home.widgets.consistency.name");

const DETAIL = "2 things";

function widget(id: HomeWidget): Widget {
  return {
    name: t(`home.widgets.${id}.name`),
    type: t(`home.widgets.${id}.type`),
    shows: t(`home.widgets.${id}.shows`),
    icon: "pin",
    body: <p>{`${id} body`}</p>,
    detail: DETAIL,
  };
}

const WIDGETS: Readonly<Record<HomeWidget, Widget>> = {
  vitals: widget("vitals"),
  fight: widget("fight"),
  consistency: widget("consistency"),
  inbox: widget("inbox"),
};
const TABLE_ROWS = HOME_WIDGET.options.length + 1;

async function renderPins(
  pins: readonly HomePin[],
  hasGoals = true,
  widgets = WIDGETS,
): Promise<void> {
  await render(inPageFrame(<HomePins savedPins={pins} hasGoals={hasGoals} widgets={widgets} />));
}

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

function wordCount(text: string): number {
  return text.split(" ").length;
}

function pinned(): Locator {
  return page.getByRole(...named("region", t("home.pinned")));
}

function allWidgets(): Locator {
  return page.getByRole(...named("region", t("home.all")));
}

describe("Home without an active goal", () => {
  test("leads to a new goal and to the goals until the Menu, which does so too, is pinned", async () => {
    const pinMenu = holdAction(vi.mocked(changeHomePinAction));
    await renderPins([{ id: "vitals", row: 0 }], false);
    const links = page.getByRole("link");

    await expect.element(links.first()).toHaveAttribute("href", NEW_GOAL_PATH);
    await expect.element(links.last()).toHaveAttribute("href", GOALS_PATH);

    await allWidgets()
      .getByRole(...named("button", t("goalOverview.pin", { name: MENU })))
      .click();

    await expect.element(links).not.toBeInTheDocument();

    await pinMenu.called;
    pinMenu.answer({ kind: "saved" });
  });

  test("says nothing about goals to someone who has one", async () => {
    await renderPins([]);

    await expect.element(allWidgets()).toBeVisible();
    await expect.element(page.getByRole("link")).not.toBeInTheDocument();
  });
});

describe("the pinned widgets on Home", () => {
  test("starts empty and pins Vitals, Fight, and the Menu from All widgets", async () => {
    const pinVitals = holdAction(vi.mocked(changeHomePinAction));
    const pinFight = holdAction(vi.mocked(changeHomePinAction));
    const pinMenu = holdAction(vi.mocked(changeHomePinAction));
    await renderPins([]);

    await expect
      .element(
        pinned().getByText(
          t("home.noPins", {
            button: t("goalOverview.pinAction"),
            list: t("home.all"),
          }),
        ),
      )
      .toBeVisible();
    await expect.element(allWidgets().getByRole("row")).toHaveLength(TABLE_ROWS);

    await allWidgets()
      .getByRole(...named("button", t("goalOverview.pin", { name: VITALS })))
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
      .getByRole(...named("button", t("goalOverview.pin", { name: FIGHT })))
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
      .getByRole(...named("button", t("goalOverview.pin", { name: MENU })))
      .click();

    await expect(pinMenu.called).resolves.toStrictEqual([
      { kind: "pin", id: "inbox", pinned: true },
    ]);
    await expect
      .element(
        pinned()
          .getByRole(...named("region", MENU))
          .getByText("inbox body"),
      )
      .toBeVisible();

    pinVitals.answer({ kind: "saved" });
    pinFight.answer({ kind: "saved" });
    pinMenu.answer({ kind: "saved" });
  });

  test("a widget's title in All widgets opens the widget in a dialog", async () => {
    await renderPins([]);
    const title = allWidgets().getByRole(...named("button", VITALS));
    const dialog = page.getByRole(...named("dialog", VITALS));
    await title.click();

    await expect.element(dialog.getByText("vitals body")).toBeVisible();

    await dialog.getByRole(...named("button", t("pinTable.close"))).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(title).toHaveFocus();
  });

  test("a pin that can't be saved says so and what to do next", async () => {
    vi.mocked(changeHomePinAction).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await renderInSite(inPageFrame(<HomePins savedPins={[]} hasGoals={true} widgets={WIDGETS} />));

    await allWidgets()
      .getByRole(...named("button", t("goalOverview.pin", { name: VITALS })))
      .click();

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("home.pinFailed"));
    await expect
      .element(
        pinned().getByText(
          t("home.noPins", {
            button: t("goalOverview.pinAction"),
            list: t("home.all"),
          }),
        ),
      )
      .toBeVisible();
  });

  test("opens the placement picker when the pointer moves a little during the click", async () => {
    await renderPins([
      { id: "vitals", row: null },
      { id: "fight", row: null },
    ]);
    const handle = pinned().getByRole(...named("button", t("reorder.reorder", { text: VITALS })));

    await userEvent.dragAndDrop(handle, handle, {
      sourcePosition: { x: 8, y: 8 },
      targetPosition: { x: 16, y: 12 },
    });

    await expect
      .element(page.getByRole(...named("combobox", t("reorder.relativeTo"))))
      .toBeVisible();
  });

  test("wraps a card's name and detail between words on a phone", async () => {
    await setViewport(PHONE_VIEWPORT);
    await renderPins([{ id: "consistency", row: null }]);
    const card = pinned().getByRole(...named("region", CONSISTENCY));
    const name = await card.getByRole(...named("heading", CONSISTENCY)).findElement();
    const detail = await card.getByText(DETAIL).findElement();
    await settled();

    expect(lineCount(name)).toBeLessThanOrEqual(wordCount(CONSISTENCY));
    expect(lineCount(detail)).toBeLessThanOrEqual(wordCount(DETAIL));
  });
});

describe("a heading in a widget", () => {
  test("is one level below the widget's own, on the page and in the dialog", async () => {
    const body = <WidgetHeading>Gnome</WidgetHeading>;
    await renderPins([{ id: "fight", row: null }], true, {
      ...WIDGETS,
      fight: { ...WIDGETS.fight, body },
    });

    await expect.element(pinned().getByRole("heading", { name: FIGHT, level: 3 })).toBeVisible();
    await expect.element(pinned().getByRole("heading", { name: "Gnome", level: 4 })).toBeVisible();

    await allWidgets()
      .getByRole(...named("button", FIGHT))
      .click();
    const dialog = page.getByRole(...named("dialog", FIGHT));

    await expect.element(dialog.getByRole("heading", { name: FIGHT, level: 2 })).toBeVisible();
    await expect.element(dialog.getByRole("heading", { name: "Gnome", level: 3 })).toBeVisible();
  });
});
