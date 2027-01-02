import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  button,
  homeInbox,
  itemsOf,
  SKETCH_HOME,
  sketch,
  square,
} from "#tests/runners/vitest/browser/shared/inbox-test-kit.tsx";
import { ADD_GOALS, FIRST_STEP } from "#tests/runners/vitest/browser/shared/no-goals-text.ts";
import { closeNotification } from "#tests/runners/vitest/browser/shared/notification-locator-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { boxOf } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  SKETCH,
  SKETCH_ID,
  STREAK_GOAL,
  STREAK_HOME,
  STREAK_PASSAGE,
  STRETCH,
  STRETCH_ID,
  TODAY,
} from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { sampleGoalId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { sampleRecord } from "#tests/shared/home-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { dayOfMonth } from "@/web/shared/utils/calendar-days.ts";

const EARLIER = "2026-11-23";
const ALREADY_DONE = "2026-11-22";
const BOTH = itemsOf(STREAK_HOME);
const BOTH_DONE = itemsOf({
  ...STREAK_HOME,
  records: [sampleRecord(STRETCH_ID, "xx.xxxx"), sampleRecord(SKETCH_ID, "x..x.x")],
});
const OTHER_GOAL = { id: sampleGoalId(), name: "Life" };
const SAVED = savedWithHistory(STREAK_GOAL.id, STREAK_PASSAGE.id, 1);

function row(text: string): Locator {
  return page.getByRole("row").filter({ hasText: text });
}

function rowNames(): readonly string[] {
  return page
    .getByRole("rowheader")
    .getByRole("link")
    .elements()
    .map(({ textContent }) => textContent);
}

function headings(text: string): Locator {
  return page.getByRole("columnheader").filter({ hasText: text });
}

function choice(name: "addTime" | "takeTime"): Locator {
  return page.getByRole(...named("menuitem", t(`goalHistory.${name}`)));
}

describe("counting a habit in the Inbox", () => {
  test("adding a time to today shows at once and keeps the focus, without a notification", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(itemsOf(SKETCH_HOME)));

    await sketch(0).click();
    await choice("addTime").click();

    await expect.element(sketch(1)).toHaveFocus();
    await expect(mark.called).resolves.toStrictEqual([
      { goalId: STREAK_GOAL.id, number: 2, date: TODAY, done: true },
    ]);

    mark.answer(SAVED);

    // The items still have the old count, so it comes back once the save has ended.
    await expect.element(sketch(0)).toBeVisible();
    await expect.element(closeNotification()).not.toBeInTheDocument();
  });

  test("a day with no times asks first, and has no time to remove", async () => {
    await renderInSite(homeInbox(itemsOf(SKETCH_HOME)));
    await sketch(0).click();

    await expect.element(choice("addTime")).toBeEnabled();
    await expect.element(choice("takeTime")).toHaveAttribute("aria-disabled", "true");
    expect(markHabitDayAction).not.toHaveBeenCalled();
  });

  test("a second time counts while the first is still being saved", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(itemsOf(SKETCH_HOME)));
    await sketch(0).click();
    await choice("addTime").click();
    await sketch(1).click();
    await choice("addTime").click();

    await expect.element(sketch(2)).toBeVisible();

    mark.answer(SAVED);
  });

  test("a change that can't be saved says so, and keeps the focus on its day", async () => {
    vi.mocked(markHabitDayAction).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await renderInSite(homeInbox(itemsOf(SKETCH_HOME)));
    await sketch(0).click();
    await choice("addTime").click();

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("home.markFailed"));
    await expect.element(sketch(0)).toHaveFocus();
  });

  test("a habit that was done today can lose its time", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(BOTH));

    await square(STRETCH, TODAY, 1).click();
    await choice("takeTime").click();

    await expect.element(square(STRETCH, TODAY, 0)).toHaveFocus();
    await expect(mark.called).resolves.toStrictEqual([
      { goalId: STREAK_GOAL.id, number: 1, date: TODAY, done: false },
    ]);

    mark.answer(SAVED);
  });

  test("no row moves when a count changes, or when the change is saved", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    const { rerender } = await renderInSite(homeInbox(BOTH));

    expect(rowNames()).toStrictEqual([SKETCH, STRETCH]);

    const before = [await boxOf(row(SKETCH)), await boxOf(row(STRETCH))];
    await sketch(0).click();
    await choice("addTime").click();

    await expect.element(sketch(1)).toBeVisible();
    expect([await boxOf(row(SKETCH)), await boxOf(row(STRETCH))]).toStrictEqual(before);

    mark.answer(SAVED);

    await expect.element(sketch(0)).toBeVisible();

    await rerender(homeInbox(BOTH_DONE.toReversed()));

    await expect.element(sketch(1)).toBeVisible();
    expect(rowNames()).toStrictEqual([SKETCH, STRETCH]);
  });
});

describe("a habit's last seven days in the Inbox", () => {
  test("adding a time to an earlier day opens no notification", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(BOTH));
    await square(SKETCH, EARLIER, 0).click();
    await choice("addTime").click();

    await expect(mark.called).resolves.toStrictEqual([
      { goalId: STREAK_GOAL.id, number: 2, date: EARLIER, done: true },
    ]);
    await expect.element(square(SKETCH, EARLIER, 1)).toBeVisible();

    mark.answer(SAVED);

    await expect.element(square(SKETCH, EARLIER, 0)).toBeVisible();
    await expect.element(closeNotification()).not.toBeInTheDocument();
  });

  test("a day it was already done can lose its time", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(BOTH));
    await square(SKETCH, ALREADY_DONE, 1).click();
    await choice("takeTime").click();

    await expect(mark.called).resolves.toStrictEqual([
      { goalId: STREAK_GOAL.id, number: 2, date: ALREADY_DONE, done: false },
    ]);
    await expect.element(square(SKETCH, ALREADY_DONE, 0)).toHaveFocus();

    mark.answer(SAVED);

    await expect.element(square(SKETCH, ALREADY_DONE, 1)).toBeVisible();
    await expect.element(closeNotification()).not.toBeInTheDocument();
  });

  test("goals with the same date share the days at the top of one table", async () => {
    await renderInSite(
      homeInbox(
        BOTH.map((item) => (item.id === STRETCH_ID ? { ...item, goal: OTHER_GOAL } : item)),
      ),
    );

    await expect
      .element(page.getByRole(...named("table", t("home.widgets.inbox.name"))))
      .toHaveLength(1);
    await expect.element(headings(t("home.today"))).toHaveLength(1);

    for (const goal of [STREAK_GOAL, OTHER_GOAL]) {
      await expect
        .element(page.getByRole("table").getByRole(...named("link", goal.name)))
        .toHaveAttribute("href", goalPath(goal.id));
    }
  });

  test("a goal where it's another day shows its own days", async () => {
    await renderInSite(
      homeInbox(
        BOTH.map((item) =>
          item.id === STRETCH_ID ? { ...item, goal: OTHER_GOAL, today: EARLIER } : item,
        ),
      ),
    );

    expect(
      headings(t("home.today"))
        .elements()
        .map(({ textContent }) => textContent),
    ).toStrictEqual([TODAY, EARLIER].map((day) => `${t("home.today")}${dayOfMonth(day)}`));
    await expect
      .element(
        row(OTHER_GOAL.name)
          .getByRole("columnheader")
          .filter({ hasText: t("home.today") }),
      )
      .toBeVisible();
  });
});

describe("Suggestions without an active goal", () => {
  test("say what to do first, and add a goal", async () => {
    await renderInSite(homeInbox([], []));

    await expect.element(page.getByText(`${FIRST_STEP} ${t("inbox.noGoals")}`)).toBeVisible();
    await expect.element(page.getByText(t("inbox.empty"))).not.toBeInTheDocument();
    await expect.element(button(t("home.addTask"))).not.toBeInTheDocument();

    await button(ADD_GOALS).click();

    await expect.element(page.getByRole(...named("dialog", t("newGoal.title")))).toBeVisible();
  });
});
