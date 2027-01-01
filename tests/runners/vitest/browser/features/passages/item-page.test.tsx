import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { replace, usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { ItemPage } from "@/web/features/passages/item-page.tsx";
import { PassageArrival } from "@/web/features/passages/passage-arrival.tsx";

const TODAY = "2026-04-12";
const TASKS = samplePassage({ id: samplePassageId(), name: null });
const HABITS = samplePassage({ id: samplePassageId(), name: null, type: "habit" });
const GARDEN_TASKS = samplePassage({ id: samplePassageId(), name: null });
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
  labels: [],
};
const SINCE = "2026-03-01";
const GARDEN: MoveGoal = { ...HERE, id: sampleGoalId(), name: "Garden", passages: [GARDEN_TASKS] };

function passport(): JSX.Element {
  return (
    <ItemPage
      goalId={HERE.id}
      passage={TASKS}
      item={PASSPORT}
      history={{ since: SINCE, checkOffs: [], totals: [] }}
      today={TODAY}
      moveGoals={[HERE, GARDEN]}
    />
  );
}

function stretch(): JSX.Element {
  return (
    <ItemPage
      goalId={HERE.id}
      passage={HABITS}
      item={STRETCH}
      history={{
        since: SINCE,
        checkOffs: [
          { date: "2026-03-30", times: 1 },
          { date: "2026-04-10", times: 1 },
          { date: "2026-04-11", times: 2 },
        ],
        totals: [],
      }}
      today={TODAY}
      moveGoals={[HERE, GARDEN]}
    />
  );
}

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

describe("an item's page", () => {
  beforeEach(() => {
    usePathname.mockReturnValue(goalPath(HERE.id, PASSPORT.id));
  });

  test("checks a task off", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(passport());

    await expect.element(page.getByText(t("itemPage.notDone"))).toBeVisible();

    await button(t("itemPage.checkOff")).click();

    await expect(check.called).resolves.toStrictEqual([
      {
        goalId: HERE.id,
        passageId: TASKS.id,
        change: { kind: "check", id: PASSPORT.id, checkedOff: true },
      },
    ]);
    await expect.element(page.getByText(t("passages.done"), { exact: true })).toBeVisible();

    check.answer(savedWithHistory(HERE.id, TASKS.id, 1));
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

  test("saves the days and the aim of a habit", async () => {
    const edit = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(stretch());
    await button(t("schedule.edit")).click();
    const dialog = page.getByRole(...named("dialog", t("schedule.edit")));
    await dialog.getByRole(...named("checkbox", "Sunday")).click();
    await dialog.getByRole(...named("button", t("schedule.more"))).click();
    await dialog.getByRole(...named("radio", t("schedule.per.weekly"))).click();
    await dialog.getByRole(...named("button", t("schedule.save"))).click();

    await expect(edit.called).resolves.toMatchObject([
      {
        passageId: HABITS.id,
        change: {
          kind: "edit",
          id: STRETCH.id,
          schedule: { days: [1, 2, 3, 4, 5, 6], aim: { times: 2, cadence: "weekly" } },
        },
      },
    ]);

    edit.answer(savedWithHistory(HERE.id, HABITS.id, 1));

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(page.getByText(t("schedule.saved"))).toBeVisible();
  });

  test("turns a task into a habit of the same goal once that is confirmed", async () => {
    const move = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(passport());
    await button(t("itemPage.turnInto.habit")).click();

    expect(changeTaskAction).not.toHaveBeenCalled();

    await page
      .getByRole("alertdialog")
      .getByRole(...named("button", t("itemPage.turnInto.habit")))
      .click();

    await expect(move.called).resolves.toMatchObject([
      { change: { kind: "move", id: PASSPORT.id, destination: HABITS.id } },
    ]);

    move.answer({ kind: "saved" });

    await expect.element(page.getByText(t("itemPage.turned.habit"))).toBeVisible();
  });

  test("a move to another goal opens the item there", async () => {
    vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
    await renderInSite(passport());
    await button(t("partMove.open")).click();
    await page
      .getByRole("dialog")
      .getByRole(...named("button", t("taskWords.move.title")))
      .click();

    await vi.waitFor(() => {
      expect(replace).toHaveBeenCalledWith(goalPath(GARDEN.id, PASSPORT.id));
    });
    expect(changeTaskAction).toHaveBeenCalledWith(
      expect.objectContaining({
        change: expect.objectContaining({
          kind: "move",
          destination: GARDEN_TASKS.id,
          destinationGoal: GARDEN.id,
        }),
      }),
    );
  });

  test("its removal opens the collection, which can undo it", async () => {
    vi.mocked(changeTaskAction).mockResolvedValueOnce(savedWithHistory(HERE.id, TASKS.id, 1));
    const collection = goalPath(HERE.id, TASKS.id);
    await renderInSite(passport());
    await button(t("taskWords.removeTask")).click();

    await vi.waitFor(() => {
      expect(replace).toHaveBeenCalledWith(collection);
    });

    usePathname.mockReturnValue(collection);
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

describe("the days of an item", () => {
  test("shows each month back to the first day it was done", async () => {
    await renderInSite(stretch());
    const back = button(t("itemPage.previousMonth"));
    const next = button(t("itemPage.nextMonth"));

    await expect.element(page.getByText(t("itemPage.times", { count: 3 }))).toBeVisible();
    await expect.element(next).toBeDisabled();

    await back.click();

    await expect.element(page.getByText(t("itemPage.times", { count: 1 }))).toBeVisible();
    await expect.element(back).toBeDisabled();
    await expect.element(next).toBeEnabled();
  });

  test("adds up what a tally counted in the month", async () => {
    await renderInSite(
      <ItemPage
        goalId={HERE.id}
        passage={samplePassage({ id: samplePassageId(), name: null, type: "tally" })}
        item={sampleTask({ id: sampleTaskId(), text: "Kilometers run" })}
        history={{
          since: SINCE,
          checkOffs: [],
          totals: [
            { date: "2026-04-02", total: "1.5" },
            { date: "2026-04-10", total: "2.25" },
          ],
        }}
        today={TODAY}
        moveGoals={[HERE]}
      />,
    );

    await expect.element(page.getByText(t("itemPage.monthTotal", { total: "3.75" }))).toBeVisible();
  });
});
