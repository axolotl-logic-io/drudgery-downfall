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
import { quickAdd } from "#tests/runners/vitest/browser/shared/parts/quick-add/browser.ts";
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
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { listQuickAddGoalsAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import { GOALS_PATH, NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { dayName, dayOfMonth } from "@/web/shared/utils/calendar-days.ts";

const CALL = "Call grandma";
const EARLIER = "2026-11-23";
const ALREADY_DONE = "2026-11-22";
const BOTH = itemsOf(STREAK_HOME);
const BOTH_DONE = itemsOf({
  ...STREAK_HOME,
  records: [sampleRecord(STRETCH_ID, "xx.xxxx"), sampleRecord(SKETCH_ID, "x..x.x")],
});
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

function choice(name: "addTime" | "takeTime"): Locator {
  return page.getByRole(...named("menuitem", t(`goalHistory.${name}`)));
}

describe("counting a habit in the Inbox", () => {
  test("adding a time to today shows at once, keeps the focus, and offers Undo", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(itemsOf(SKETCH_HOME)));

    await sketch(0).click();
    await choice("addTime").click();

    await expect.element(sketch(1)).toHaveFocus();
    await expect(mark.called).resolves.toStrictEqual([
      { goalId: STREAK_GOAL.id, number: 2, date: TODAY, done: true },
    ]);

    mark.answer(SAVED);

    await expect.element(page.getByText(t("schedule.timeAdded"))).toBeVisible();

    const undo = holdAction(vi.mocked(changeTaskAction));
    await button(t("passages.undo")).click();

    await expect(undo.called).resolves.toStrictEqual([
      {
        goalId: STREAK_GOAL.id,
        passageId: STREAK_PASSAGE.id,
        change: { kind: "undo", version: 1 },
      },
    ]);

    undo.answer({ kind: "saved" });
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

    await expect.element(page.getByText(t("schedule.timeAdded"))).toBeVisible();

    await rerender(homeInbox(BOTH_DONE.toReversed()));

    await expect.element(sketch(1)).toBeVisible();
    expect(rowNames()).toStrictEqual([SKETCH, STRETCH]);
  });
});

describe("a habit's last seven days in the Inbox", () => {
  test("adding a time to an earlier day offers Undo", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(BOTH));
    await square(SKETCH, EARLIER, 0).click();
    await choice("addTime").click();

    await expect(mark.called).resolves.toStrictEqual([
      { goalId: STREAK_GOAL.id, number: 2, date: EARLIER, done: true },
    ]);
    await expect.element(square(SKETCH, EARLIER, 1)).toBeVisible();

    mark.answer(SAVED);

    await expect
      .element(page.getByText(t("schedule.timeAddedOn", { day: dayName(EARLIER) })))
      .toBeVisible();
    await expect.element(button(t("passages.undo"))).toBeVisible();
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

    await expect
      .element(page.getByText(t("schedule.timeTakenOn", { day: dayName(ALREADY_DONE) })))
      .toBeVisible();
  });

  test("each goal has a table with its name, its own date today, and its habits", async () => {
    const other = { id: sampleGoalId(), name: "Life" };
    await renderInSite(
      homeInbox(
        BOTH.map((item) =>
          item.id === STRETCH_ID ? { ...item, goal: other, today: EARLIER } : item,
        ),
      ),
    );

    for (const { goal, habit, day } of [
      { goal: STREAK_GOAL, habit: SKETCH, day: TODAY },
      { goal: other, habit: STRETCH, day: EARLIER },
    ]) {
      const table = page.getByRole(...named("table", t("home.habitsOf", { goal: goal.name })));

      await expect
        .element(table.getByRole(...named("link", goal.name)))
        .toHaveAttribute("href", goalPath(goal.id));
      await expect
        .element(table.getByRole("columnheader").filter({ hasText: t("home.today") }))
        .toHaveTextContent(`${t("home.today")}${dayOfMonth(day)}`);
      expect(table.getByRole("rowheader").elements()).toHaveLength(1);
      await expect
        .element(table.getByRole("rowheader").getByRole(...named("link", habit)))
        .toBeVisible();
    }
  });
});

describe("adding a task from the Menu", () => {
  test("opens Quick Add, which starts empty and returns focus to the button", async () => {
    vi.mocked(listQuickAddGoalsAction).mockResolvedValue({
      kind: "saved",
      goals: [
        {
          id: STREAK_GOAL.id,
          name: STREAK_GOAL.name,
          sharing: { kind: "private" },
          passages: [],
          today: TODAY,
        },
      ],
    });
    await renderInSite(homeInbox(BOTH));
    const add = button(t("home.addTask"));
    await add.click();

    await expect.element(quickAdd.text()).toHaveFocus();

    await quickAdd.text().fill(CALL);
    await quickAdd.closeButton().click();

    await expect.element(quickAdd.dialog()).not.toBeInTheDocument();
    await expect.element(add).toHaveFocus();

    await add.click();

    await expect.element(quickAdd.text()).toHaveValue("");
  });

  test("without an active goal, the Inbox leads to a new goal and to the goals", async () => {
    await renderInSite(homeInbox([], []));
    const links = page.getByRole("link");

    await expect.element(links.first()).toHaveAttribute("href", NEW_GOAL_PATH);
    await expect.element(links.last()).toHaveAttribute("href", GOALS_PATH);
    await expect.element(button(t("home.addTask"))).not.toBeInTheDocument();
  });
});
