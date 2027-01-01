import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  button,
  homeInbox,
  itemsOf,
  SKETCH_HOME,
  sketch,
} from "#tests/runners/vitest/browser/shared/inbox-test-kit.tsx";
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
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { sampleRecord } from "#tests/shared/home-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import { GOALS_PATH, NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { dayName } from "@/web/shared/utils/calendar-days.ts";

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

function rowNames(): readonly (string | undefined)[] {
  return page
    .getByRole("rowheader")
    .getByRole("link")
    .elements()
    .map(({ textContent }) => textContent)
    .filter((name) => name !== STREAK_GOAL.name);
}

function dailyCount(text: string, times: number, aim = 1): Locator {
  return row(text).getByText(t("schedule.count.daily", { times, aim }));
}

function square(date: string, count: number): Locator {
  return button(t("goalHistory.square", { habit: SKETCH, day: dayName(date), count }));
}

describe("counting a habit in the Inbox", () => {
  test("a habit that meets its aim stays with the focus, leaves the count for today, and offers Undo", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(itemsOf(SKETCH_HOME)));

    await expect.element(page.getByText(t("inbox.forToday", { count: 1 }))).toBeVisible();

    await sketch().click();

    await expect.element(dailyCount(SKETCH, 1)).toBeVisible();
    await expect.element(page.getByText(t("inbox.forToday", { count: 0 }))).toBeVisible();
    await expect.element(sketch()).toHaveFocus();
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

  test("quick presses each count", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    const twice = SKETCH_HOME.tasks.map((task) => ({ ...task, aimTimes: 2 }));
    await renderInSite(homeInbox(itemsOf({ ...SKETCH_HOME, tasks: twice })));
    await sketch().click();
    await sketch().click();

    await expect.element(dailyCount(SKETCH, 2, 2)).toBeVisible();

    mark.answer(SAVED);
  });

  test("a habit that was done today can lose its time", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(BOTH));

    await expect.element(dailyCount(STRETCH, 1)).toBeVisible();

    await button(t("schedule.takeTime", { text: STRETCH })).click();

    await expect.element(dailyCount(STRETCH, 0)).toBeVisible();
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
    await sketch().click();

    await expect.element(dailyCount(SKETCH, 1)).toBeVisible();
    expect([await boxOf(row(SKETCH)), await boxOf(row(STRETCH))]).toStrictEqual(before);

    mark.answer(SAVED);

    await expect.element(page.getByText(t("schedule.timeAdded"))).toBeVisible();

    await rerender(homeInbox(BOTH_DONE.toReversed()));

    await expect.element(dailyCount(SKETCH, 1)).toBeVisible();
    expect(rowNames()).toStrictEqual([SKETCH, STRETCH]);
  });
});

describe("a habit's last seven days in the Inbox", () => {
  test("selecting an earlier day adds one time and offers Undo", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(BOTH));
    await square(EARLIER, 0).click();

    await expect(mark.called).resolves.toStrictEqual([
      { goalId: STREAK_GOAL.id, number: 2, date: EARLIER, done: true },
    ]);
    await expect.element(square(EARLIER, 1)).toBeVisible();

    mark.answer(SAVED);

    await expect
      .element(page.getByText(t("schedule.timeAddedOn", { day: dayName(EARLIER) })))
      .toBeVisible();
    await expect.element(button(t("passages.undo"))).toBeVisible();
  });

  test("a day it was already done can lose its time", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(homeInbox(BOTH));
    await square(ALREADY_DONE, 1).click();
    await page.getByRole(...named("menuitem", t("goalHistory.takeTime"))).click();

    await expect(mark.called).resolves.toStrictEqual([
      { goalId: STREAK_GOAL.id, number: 2, date: ALREADY_DONE, done: false },
    ]);
    await expect.element(square(ALREADY_DONE, 0)).toHaveFocus();

    mark.answer(SAVED);

    await expect
      .element(page.getByText(t("schedule.timeTakenOn", { day: dayName(ALREADY_DONE) })))
      .toBeVisible();
  });

  test("counts the days in a row that met the aim", async () => {
    await renderInSite(homeInbox(BOTH));

    await expect.element(row(STRETCH).getByText("4", { exact: true })).toBeVisible();
  });

  test("goals with different dates today have a table each", async () => {
    await renderInSite(
      homeInbox(BOTH.map((item) => (item.id === STRETCH_ID ? { ...item, today: EARLIER } : item))),
    );

    for (const day of [TODAY, EARLIER]) {
      await expect
        .element(page.getByRole(...named("table", t("inbox.habitsOn", { day: dayName(day) }))))
        .toBeVisible();
    }
  });
});

describe("adding a habit from the Inbox", () => {
  test("canceling discards the draft and restores focus to Add", async () => {
    await renderInSite(homeInbox(BOTH));
    const add = button(t("home.addTask"));
    const field = page.getByRole(...named("textbox", t("habitWords.task")));
    await add.click();
    await field.fill(CALL);
    const dialog = page.getByRole(...named("dialog", t("home.addTask")));
    await dialog.getByRole(...named("button", t("home.cancel"))).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(add).toHaveFocus();

    await add.click();

    await expect.element(field).toHaveValue("");
  });

  test("without an active goal, the Inbox leads to a new goal and to the goals", async () => {
    await renderInSite(homeInbox([], { choices: [], defaultId: undefined }));
    const links = page.getByRole("link");

    await expect.element(links.first()).toHaveAttribute("href", NEW_GOAL_PATH);
    await expect.element(links.last()).toHaveAttribute("href", GOALS_PATH);
    await expect.element(button(t("home.addTask"))).not.toBeInTheDocument();
  });
});
