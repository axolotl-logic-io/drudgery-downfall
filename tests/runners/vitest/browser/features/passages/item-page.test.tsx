import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { boxOf, setViewport } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { replace, usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { ItemPage } from "@/web/features/passages/item-page.tsx";
import { PassageArrival } from "@/web/features/passages/passage-arrival.tsx";

const WIDE_VIEWPORT = { width: 1280, height: 900 };
const TODAY = "2026-04-12";
const TASKS = samplePassage({ id: samplePassageId(), name: null });
const HABITS = samplePassage({ id: samplePassageId(), name: null, type: "habit" });
const GARDEN_TASKS = samplePassage({ id: samplePassageId(), name: null });
const GARDEN_HABITS = samplePassage({ id: samplePassageId(), name: null, type: "habit" });
const PASSPORT = sampleTask({ id: sampleTaskId(), text: "Renew the passport", taskNumber: 1 });
const STRETCH = sampleTask({
  id: sampleTaskId(),
  text: "Stretch for ten minutes",
  taskNumber: 2,
  recurring: true,
});
const HERE: MoveGoal = {
  id: sampleGoalId(),
  name: "Travel",
  active: true,
  sharing: { kind: "private" },
  nextTaskNumber: 3,
  passages: [TASKS, HABITS],
};
const SINCE = "2026-03-01";
const GARDEN: MoveGoal = {
  ...HERE,
  id: sampleGoalId(),
  name: "Garden",
  passages: [GARDEN_HABITS, GARDEN_TASKS],
};

function passport(): JSX.Element {
  return (
    <ItemPage
      goalId={HERE.id}
      passage={TASKS}
      item={PASSPORT}
      history={{ since: SINCE, checkOffs: [] }}
      today={TODAY}
      moveGoals={[HERE, GARDEN]}
    />
  );
}

function stretch(timesToday = 0): JSX.Element {
  return (
    <ItemPage
      goalId={HERE.id}
      passage={HABITS}
      item={{ ...STRETCH, timesToday, timesInPeriod: timesToday }}
      history={{
        since: SINCE,
        checkOffs: [
          { date: "2026-03-30", times: 1 },
          { date: "2026-04-10", times: 1 },
          { date: "2026-04-11", times: 2 },
          ...(timesToday > 0 ? [{ date: TODAY, times: timesToday }] : []),
        ],
      }}
      today={TODAY}
      moveGoals={[HERE, GARDEN]}
    />
  );
}

function timesToday(count: number): Locator {
  return page.getByText(t("schedule.timesToday", { count }), { exact: true });
}

function state(done: boolean): string {
  return t("itemPage.state", { done: String(done) });
}

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

describe("an item's page", () => {
  beforeEach(() => {
    usePathname.mockReturnValue(goalPath(HERE.id, PASSPORT.id));
  });

  test.for([WIDE_VIEWPORT, { width: 390, height: 844 }, NARROWEST_VIEWPORT])(
    "completing a task at $width pixels leaves the other buttons in place",
    async (viewport) => {
      await setViewport(viewport);
      const check = holdAction(vi.mocked(changeTaskAction));
      await renderInSite(passport());
      const names = [t("itemPage.edit"), t("itemPage.move"), t("itemPage.remove")];
      const places = (): Promise<readonly DOMRect[]> =>
        Promise.all(names.map((name) => boxOf(button(name))));
      const before = await places();

      await expect.element(page.getByText(state(false))).toHaveAttribute("aria-live", "polite");

      await button(t("itemPage.checkOff")).click();

      await expect(check.called).resolves.toStrictEqual([
        {
          goalId: HERE.id,
          passageId: TASKS.id,
          change: { kind: "check", id: PASSPORT.id, checkedOff: true },
        },
      ]);
      await expect.element(page.getByText(state(true), { exact: true })).toBeVisible();
      await expect.element(button(t("itemPage.takeBack"))).toBeVisible();
      await expect(places()).resolves.toStrictEqual(before);

      check.answer(savedWithHistory(HERE.id, TASKS.id, 1));
    },
  );

  test.for([
    { kind: "task", shown: passport },
    { kind: "habit", shown: stretch },
  ])("leaves out the number of a $kind", async ({ shown }) => {
    await renderInSite(shown());

    await expect.element(button(t("itemPage.edit"))).toBeVisible();
    await expect.element(page.getByText(/#\d/u)).not.toBeInTheDocument();
  });

  test("counts every quick press on a habit's Add button, and says the new count", async () => {
    vi.mocked(markHabitDayAction).mockResolvedValue({ kind: "saved" });
    const first = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(stretch());
    const add = button(t("schedule.addTime", { text: STRETCH.text }));
    await add.click();
    await add.click();
    await add.click();

    await expect.element(timesToday(3)).toHaveAttribute("aria-live", "polite");
    await expect.element(add).toHaveFocus();

    first.answer(savedWithHistory(HERE.id, HABITS.id, 1));

    await vi.waitFor(() => {
      expect(markHabitDayAction).toHaveBeenCalledTimes(3);
    });
    expect(markHabitDayAction).toHaveBeenLastCalledWith({
      goalId: HERE.id,
      number: STRETCH.taskNumber,
      date: TODAY,
      done: true,
    });
  });

  test("takes back a habit's times one by one, and stops at zero with the focus in place", async () => {
    const mark = holdAction(vi.mocked(markHabitDayAction));
    await renderInSite(stretch(1));
    const take = button(t("schedule.takeTime", { text: STRETCH.text }));

    await expect.element(take).toBeEnabled();

    await take.click();

    await expect(mark.called).resolves.toStrictEqual([
      { goalId: HERE.id, number: STRETCH.taskNumber, date: TODAY, done: false },
    ]);
    await expect.element(timesToday(0)).toBeInTheDocument();
    await expect.element(take).toBeDisabled();
    await expect.element(take).toHaveFocus();

    await userEvent.keyboard(" ");

    expect(markHabitDayAction).toHaveBeenCalledTimes(1);

    mark.answer(savedWithHistory(HERE.id, HABITS.id, 1));

    await expect.element(page.getByText(t("schedule.timeTaken"))).toBeVisible();
  });

  test("says how many days in a row a habit was done", async () => {
    await renderInSite(stretch());

    await expect
      .element(
        page.getByText(
          t("itemPage.streak", { count: 2, unit: t("schedule.streakUnit.daily", { count: 2 }) }),
        ),
      )
      .toBeVisible();
  });

  test("saves each change to the schedule at once", async () => {
    const days = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(stretch());
    const sunday = page.getByRole(...named("checkbox", "Sunday"));
    await sunday.click();

    await expect(days.called).resolves.toMatchObject([
      {
        passageId: HABITS.id,
        change: {
          kind: "edit",
          id: STRETCH.id,
          text: STRETCH.text,
          schedule: { days: [1, 2, 3, 4, 5, 6], aim: { times: 1, cadence: "daily" } },
        },
      },
    ]);
    await expect.element(sunday).not.toBeChecked();

    // The second change keeps the first, which the site has not answered yet.
    const aim = holdAction(vi.mocked(changeTaskAction));
    await page.getByRole(...named("radio", t("schedule.per.weekly"))).click();
    days.answer(savedWithHistory(HERE.id, HABITS.id, 1));

    await expect(aim.called).resolves.toMatchObject([
      {
        change: { schedule: { days: [1, 2, 3, 4, 5, 6], aim: { times: 1, cadence: "weekly" } } },
      },
    ]);

    aim.answer(savedWithHistory(HERE.id, HABITS.id, 2));

    await expect.element(page.getByText(t("schedule.saved"))).toBeVisible();
  });

  test("saves a typed number of times once, when someone leaves the field", async () => {
    const edit = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(stretch());
    const times = page.getByRole(...named("textbox", t("schedule.times")));
    await times.fill("12");

    await expect.element(page.getByText(t("schedule.timesUnit", { times: 12 }))).toBeVisible();
    expect(changeTaskAction).not.toHaveBeenCalled();

    await userEvent.tab();

    await expect(edit.called).resolves.toMatchObject([
      { change: { schedule: { aim: { times: 12, cadence: "daily" } } } },
    ]);
    expect(changeTaskAction).toHaveBeenCalledTimes(1);

    edit.answer(savedWithHistory(HERE.id, HABITS.id, 1));
  });

  test("says that a schedule was not saved, and shows the saved one again", async () => {
    vi.mocked(changeTaskAction).mockRejectedValueOnce(new Error("offline"));
    await renderInSite(passport());
    const sunday = page.getByRole(...named("checkbox", "Sunday"));
    await sunday.click();

    await expect.element(page.getByText(t("passages.changeFailed"))).toBeVisible();
    await expect.element(sunday).toBeChecked();
  });

  test("its edit makes a one-off task repeatable, on any day unless someone chooses others", async () => {
    const edit = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(passport());
    await button(t("itemPage.edit")).click();
    const dialog = page.getByRole(...named("dialog", t("taskWords.editTask")));
    await dialog.getByRole(...named("radio", t("passages.kinds.habit"))).click();

    await expect.element(dialog.getByText(t("passages.turnsInto.habit"))).toBeVisible();

    await dialog.getByRole(...named("radio", t("schedule.per.weekly"))).click();
    await dialog.getByRole(...named("button", t("passages.saveEdit"))).click();

    await expect(edit.called).resolves.toMatchObject([
      {
        passageId: TASKS.id,
        change: {
          kind: "edit",
          id: PASSPORT.id,
          destination: HABITS.id,
          schedule: { aim: { times: 1, cadence: "weekly" } },
        },
      },
    ]);

    edit.answer({ kind: "saved" });

    await expect.element(page.getByText(t("passages.turned.habit"))).toBeVisible();
  });

  test("its edit says that a repeatable task loses its streak as a one-off task", async () => {
    const edit = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(stretch());
    await button(t("itemPage.edit")).click();
    const dialog = page.getByRole(...named("dialog", t("habitWords.editTask")));
    await dialog.getByRole(...named("radio", t("passages.kinds.task"))).click();

    await expect
      .element(dialog.getByText(t("passages.turnsInto.task", { finished: "false" })))
      .toBeVisible();
    await expect
      .element(dialog.getByRole(...named("textbox", t("schedule.times"))))
      .not.toBeInTheDocument();

    await dialog.getByRole(...named("button", t("passages.endStreak"))).click();

    await expect(edit.called).resolves.toMatchObject([
      { passageId: HABITS.id, change: { kind: "edit", destination: TASKS.id } },
    ]);

    edit.answer({ kind: "saved" });

    await expect.element(page.getByText(t("passages.turned.task"))).toBeVisible();
  });

  test.for([
    { kind: "task", shown: passport, id: PASSPORT.id, words: "taskWords", to: GARDEN_TASKS },
    { kind: "habit", shown: stretch, id: STRETCH.id, words: "habitWords", to: GARDEN_HABITS },
  ] as const)(
    "a $kind moves to the same collection of another goal, and opens there",
    async ({ shown, id, words, to }) => {
      vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
      await renderInSite(shown());
      await button(t("itemPage.move")).click();
      const dialog = page.getByRole(...named("dialog", t(`${words}.move.title`)));

      await expect
        .element(dialog.getByRole("combobox"))
        .toHaveAccessibleName(t("passages.fields.goal"));

      await dialog.getByRole(...named("button", t(`${words}.move.title`))).click();

      await vi.waitFor(() => {
        expect(replace).toHaveBeenCalledWith(goalPath(GARDEN.id, id));
      });
      expect(changeTaskAction).toHaveBeenCalledWith(
        expect.objectContaining({
          change: expect.objectContaining({
            kind: "move",
            destination: to.id,
            destinationGoal: GARDEN.id,
          }),
        }),
      );
    },
  );

  test("its removal opens the goal, which can undo it", async () => {
    vi.mocked(changeTaskAction).mockResolvedValueOnce(savedWithHistory(HERE.id, TASKS.id, 1));
    const goal = goalPath(HERE.id);
    await renderInSite(passport());
    await button(t("itemPage.remove")).click();

    await vi.waitFor(() => {
      expect(replace).toHaveBeenCalledWith(goal);
    });

    usePathname.mockReturnValue(goal);
    await renderInSite(<PassageArrival />);

    await expect.element(page.getByText(t("taskWords.taskRemoved"))).toBeVisible();

    vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
    await button(t("passages.undo")).click();

    await expect.element(page.getByText(t("passages.undoneChange"))).toBeVisible();
    expect(vi.mocked(changeTaskAction).mock.lastCall).toMatchObject([
      { goalId: HERE.id, passageId: TASKS.id, change: { kind: "undo" } },
    ]);
  });
});
