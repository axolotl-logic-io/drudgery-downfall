import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { HISTORY as SAMPLE } from "#storybook/shared/goal-history.ts";
import { HABIT, HABITS, TALLY, TASKS, TODAY } from "#storybook/shared/passages.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { setFinishDayAction } from "@/actions/features/passages/finish-day-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import { setTallyDayAction } from "@/actions/features/tallies/tally-actions.ts";
import type { GoalHistory as GoalHistoryData } from "@/domain/features/goals/goal-history.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { GoalHistory } from "@/web/features/goals/goal-history.tsx";
import { formatTally } from "@/web/features/tallies/amount.ts";
import { dayName } from "@/web/shared/utils/calendar-days.ts";

const { goalId } = SAMPLE;
const REFUSED = "The site refused this change.";
const PROBLEM = { kind: "problem", text: REFUSED } as const;
const DONE_ONCE = "2026-12-16";
const LAST_WEEK = "2026-12-07";

const DRAFT = "Send the draft to my adviser";
const FIGURES = "Print the figures";
const LIBRARIAN = "Email the librarian";
const DRAFT_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000851");

const HISTORY: GoalHistoryData = {
  ...SAMPLE,
  finished: [
    { id: DRAFT_ID, passageId: TASKS.id, text: DRAFT, finishedOn: "2026-12-17" },
    {
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000852"),
      passageId: TASKS.id,
      text: FIGURES,
      finishedOn: "2026-12-16",
    },
    {
      id: TASK_ID.parse("00000000-0000-4000-8000-000000000853"),
      passageId: TASKS.id,
      text: LIBRARIAN,
      finishedOn: "2026-12-08",
    },
  ],
};

function notice(text: string): Locator {
  return page.getByText(text, { exact: true });
}

function square(date: string, count: number): Locator {
  return page.getByRole(
    ...named("button", t("goalHistory.square", { habit: HABIT.text, day: dayName(date), count })),
  );
}

function amount(date: string, total: string): Locator {
  return page.getByRole(
    ...named(
      "button",
      t("goalHistory.changeAmount", {
        item: TALLY.text,
        day: dayName(date),
        total: formatTally(total),
      }),
    ),
  );
}

function row(text: string): Locator {
  return page.getByRole("listitem").filter({ hasText: text });
}

function changeDay(text: string): Locator {
  return page.getByRole(...named("button", t("goalHistory.changeDayOf", { text })));
}

function putBack(text: string): Locator {
  return page.getByRole(...named("button", t("goalHistory.putBackNamed", { text })));
}

function finishedOn(date: string): string {
  return t("goalHistory.finishedOn", { day: dayName(date) });
}

function renderHistory(history: GoalHistoryData = HISTORY): ReturnType<typeof renderInSite> {
  return renderInSite(<GoalHistory history={history} />);
}

async function setTotal(date: string, before: string, total: string): Promise<void> {
  await amount(date, before).click();
  await page
    .getByRole(
      ...named("spinbutton", t("goalHistory.totalOn", { tally: TALLY.text, day: dayName(date) })),
    )
    .fill(total);
  await userEvent.keyboard("{Enter}");
}

async function setDay(text: string, date: string): Promise<void> {
  await changeDay(text).click();
  await page.getByLabelText(t("goalHistory.dayOf", { text }), { exact: true }).fill(date);
  await userEvent.keyboard("{Enter}");
}

async function takeBack(date: string): Promise<void> {
  await square(date, 1).click();
  await page.getByRole(...named("menuitem", t("goalHistory.takeTime"))).click();
}

describe("a day of a repeatable task", () => {
  test("an empty day takes one time at once, and Undo takes it back", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    const undo = holdAction(vi.mocked(changeTaskAction));
    await renderHistory();
    await square(TODAY, 0).click();

    await expect(mark.called).resolves.toStrictEqual([
      { goalId, number: HABIT.taskNumber, date: TODAY, done: true },
    ]);
    await expect.element(square(TODAY, 1)).toHaveFocus();

    const saved = savedWithHistory(goalId, HABITS.id, 3);
    mark.answer(saved);

    await expect.element(notice(t("schedule.timeAdded"))).toBeVisible();

    await page.getByRole(...named("button", t("passages.undo"))).click();

    await expect(undo.called).resolves.toStrictEqual([saved.historyRequest]);

    undo.answer({ kind: "saved" });

    await expect.element(notice(t("passages.undoneChange"))).toBeVisible();
  });

  test("a time taken from a done day comes back when the site refuses", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderHistory();
    await takeBack(DONE_ONCE);

    await expect(mark.called).resolves.toStrictEqual([
      { goalId, number: HABIT.taskNumber, date: DONE_ONCE, done: false },
    ]);
    await expect.element(square(DONE_ONCE, 0)).toHaveFocus();

    mark.answer(PROBLEM);

    await expect.element(notice(REFUSED)).toBeVisible();
    await expect.element(square(DONE_ONCE, 1)).toHaveFocus();
  });

  test("newer data that has a time already doesn't count it twice", async () => {
    const first = holdAction(vi.mocked(markHabitDayAction));
    const second = holdAction(vi.mocked(markHabitDayAction));
    const view = await renderHistory();
    await square(TODAY, 0).click();
    await square(TODAY, 1).click();
    await page.getByRole(...named("menuitem", t("goalHistory.addTime"))).click();

    await expect.element(square(TODAY, 2)).toBeVisible();

    const [record] = HISTORY.habits;
    const newer = {
      ...HISTORY,
      habits:
        record === undefined
          ? []
          : [{ ...record, days: [...record.days, { date: TODAY, times: 1 }] }],
    };
    await view.rerender(<GoalHistory history={newer} />);

    await expect.element(square(TODAY, 2)).toBeVisible();

    first.answer({ kind: "saved" });
    second.answer(PROBLEM);

    await expect.element(notice(REFUSED)).toBeVisible();
    await expect.element(square(TODAY, 1)).toBeVisible();
  });
});

describe("a day of a tally", () => {
  test.for([
    { name: "a day with no count", date: "2026-12-10", before: "0", total: "75.5" },
    { name: "zero on a day outside the last seven", date: "2026-12-09", before: "460", total: "0" },
  ])("saves $name, and goes back to the day's button", async ({ date, before, total }) => {
    const set = holdAction(vi.mocked(setTallyDayAction));
    await renderHistory();
    await setTotal(date, before, total);

    await expect(set.called).resolves.toStrictEqual([{ goalId, id: TALLY.id, date, total }]);
    await expect.element(amount(date, total)).toHaveFocus();

    set.answer({ kind: "saved", date });

    await expect.element(notice(t("tallies.saved"))).toBeVisible();
  });

  test("of two quick changes, the later total shows, and a refusal brings back the first", async () => {
    const first = holdAction(vi.mocked(setTallyDayAction));
    const second = holdAction(vi.mocked(setTallyDayAction));
    await renderHistory();
    await setTotal(TODAY, "600", "610");
    await setTotal(TODAY, "610", "620");

    await expect.element(amount(TODAY, "620")).toBeVisible();

    first.answer(PROBLEM);
    second.answer(PROBLEM);

    await expect.element(notice(REFUSED)).toBeVisible();
    await expect.element(amount(TODAY, "600")).toBeVisible();
  });
});

describe("the day that someone finished a task", () => {
  test("moves the task to its new week at once, and focus goes with it", async () => {
    const finish = holdAction(vi.mocked(setFinishDayAction));
    await renderHistory();
    await setDay(DRAFT, LAST_WEEK);

    await expect(finish.called).resolves.toStrictEqual([
      { goalId, passageId: TASKS.id, id: DRAFT_ID, date: LAST_WEEK },
    ]);
    await expect.element(row(DRAFT).getByText(finishedOn(LAST_WEEK))).toBeVisible();
    await expect.element(changeDay(DRAFT)).toHaveFocus();

    finish.answer({ kind: "saved" });

    await expect
      .element(notice(t("goalHistory.dayChanged", { text: DRAFT, day: dayName(LAST_WEEK) })))
      .toBeVisible();
  });

  test("goes back, with focus, when the save fails", async () => {
    const finish = Promise.withResolvers<never>();
    vi.mocked(setFinishDayAction).mockReturnValueOnce(finish.promise);
    await renderHistory();
    await setDay(DRAFT, LAST_WEEK);

    await expect.element(row(DRAFT).getByText(finishedOn(LAST_WEEK))).toBeVisible();

    finish.reject(new TypeError("Failed to fetch"));

    await expect.element(notice(t("goalHistory.finishDayFailed"))).toBeVisible();
    await expect.element(row(DRAFT).getByText(finishedOn("2026-12-17"))).toBeVisible();
    await expect.element(changeDay(DRAFT)).toHaveFocus();
  });

  test.for([
    { name: "a day that hasn't come yet", date: "2026-12-20" },
    { name: "a day in a year of two digits", date: "0026-12-17" },
  ])("can't be $name", async ({ date }) => {
    await renderHistory();
    await setDay(DRAFT, date);

    await expect
      .element(page.getByLabelText(t("goalHistory.dayOf", { text: DRAFT }), { exact: true }))
      .toBeInvalid();
    expect(setFinishDayAction).not.toHaveBeenCalled();
  });
});

describe("putting a finished task back", () => {
  test("removes it at once, moves focus to the next one, and offers Undo", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderHistory();
    await putBack(DRAFT).click();

    await expect(check.called).resolves.toStrictEqual([
      {
        goalId,
        passageId: TASKS.id,
        change: { kind: "check", id: DRAFT_ID, checkedOff: false },
      },
    ]);
    await expect.element(row(DRAFT)).not.toBeInTheDocument();
    await expect.element(page.getByRole(...named("link", FIGURES))).toHaveFocus();

    check.answer(savedWithHistory(goalId, TASKS.id, 3));

    await expect.element(notice(t("goalHistory.isBack", { text: DRAFT }))).toBeVisible();
    await expect.element(page.getByRole(...named("button", t("passages.undo")))).toBeVisible();
  });

  test("moves focus to another week when it was the only one of its week", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderHistory();
    await putBack(LIBRARIAN).click();
    await check.called;

    await expect.element(page.getByRole(...named("link", FIGURES))).toHaveFocus();

    check.answer({ kind: "saved" });
  });

  test("shows it again when the site refuses", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderHistory();
    await putBack(DRAFT).click();

    await expect.element(row(DRAFT)).not.toBeInTheDocument();

    check.answer(PROBLEM);

    await expect.element(notice(REFUSED)).toBeVisible();
    await expect.element(row(DRAFT)).toBeVisible();
  });
});
