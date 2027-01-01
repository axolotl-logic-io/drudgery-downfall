import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { boxOf, setViewport } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { smallTargets } from "#tests/shared/touch-targets-test-kit.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { GoalContents } from "@/web/features/goals/goal-contents.tsx";
import { daysText } from "@/web/features/schedules/schedule-text.ts";

const GOAL_ID = sampleGoalId();
const HABITS = samplePassage({ id: samplePassageId(), name: null, type: "habit" });
const TASKS = samplePassage({ id: samplePassageId(), name: null });
const TODAY = "2026-11-24";
const SAVED = savedWithHistory(GOAL_ID, HABITS.id, 1);

function habit(text: string, taskNumber: number, days: Task["days"]): Task {
  return sampleTask({ id: sampleTaskId(), text, taskNumber, days, recurring: true });
}

const STRETCH = habit("Stretch for ten minutes", 1, [1, 3, 5]);
const SKETCH = habit("Sketch the fox", 2, []);
const READ = habit("Read one page aloud", 3, []);

function shownHabits(...contents: readonly Task[]): JSX.Element {
  return (
    <GoalContents
      goalId={GOAL_ID}
      passages={[
        { passage: HABITS, href: goalPath(GOAL_ID), content: { kind: "list", contents } },
        { passage: TASKS, href: goalPath(GOAL_ID), content: { kind: "list", contents: [] } },
      ]}
      habits={{
        goal: { id: GOAL_ID, name: "Practice" },
        today: TODAY,
        habits: contents.map((each) => ({ habit: each, since: "2026-11-01", days: [] })),
      }}
      moveGoals={[]}
    />
  );
}

function row({ text }: Task): Locator {
  return page.getByRole("row").filter({ hasText: text });
}

function handleOf({ text }: Task): Locator {
  return page.getByRole(...named("button", t("reorder.reorder", { text })));
}

function menuOf({ text }: Task): Locator {
  return page.getByRole(...named("button", t("passages.actions", { text })));
}

async function removeFromMenu(task: Task): Promise<void> {
  menuOf(task).element().focus();
  await userEvent.keyboard("{Enter}");
  const remove = await page
    .getByRole(...named("menuitem", t("habitWords.removeTask")))
    .findElement();
  remove.focus();
  await userEvent.keyboard("{Enter}");
}

describe("the repeatable subgoals of a goal", () => {
  test("arrow keys reorder a subgoal and leave focus on its handle", async () => {
    const place = holdAction(vi.mocked(changeTaskAction));
    const view = await renderInSite(shownHabits(STRETCH, SKETCH, READ));
    handleOf(STRETCH).element().focus();
    await userEvent.keyboard("{ArrowDown}");

    await expect(place.called).resolves.toStrictEqual([
      {
        goalId: GOAL_ID,
        passageId: HABITS.id,
        change: { kind: "place", id: STRETCH.id, before: READ.id },
      },
    ]);

    await view.rerender(shownHabits(SKETCH, STRETCH, READ));
    place.answer({ kind: "saved" });

    await expect.element(page.getByText(t("reorder.reordered"))).toBeInTheDocument();
    await expect.element(handleOf(STRETCH)).toHaveFocus();
  });

  test("dragging a handle past the last row puts the subgoal last", async () => {
    const place = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(shownHabits(STRETCH, SKETCH, READ));
    const { height } = await boxOf(row(READ));
    await userEvent.dragAndDrop(handleOf(STRETCH), row(READ), {
      targetPosition: { x: 20, y: height - 4 },
    });

    await expect(place.called).resolves.toMatchObject([
      { change: { kind: "place", id: STRETCH.id, before: undefined } },
    ]);

    place.answer({ kind: "saved" });
  });

  test("a subgoal shows its scheduled days", async () => {
    await renderInSite(shownHabits(STRETCH));

    await expect.element(row(STRETCH).getByText(daysText(t, STRETCH.days))).toBeVisible();
  });

  test("the menu opens the dialog that edits the subgoal", async () => {
    await renderInSite(shownHabits(STRETCH, SKETCH));
    await menuOf(SKETCH).click();
    await page.getByRole(...named("menuitem", t("habitWords.editTask"))).click();

    await expect
      .element(
        page
          .getByRole(...named("dialog", t("habitWords.editTask")))
          .getByRole(...named("textbox", t("habitWords.task"))),
      )
      .toHaveValue(SKETCH.text);
  });

  test("removing a subgoal focuses the next one, and removing the last focuses the add button", async () => {
    const first = holdAction(vi.mocked(changeTaskAction));
    const view = await renderInSite(shownHabits(STRETCH, SKETCH));
    await removeFromMenu(STRETCH);

    await expect(first.called).resolves.toMatchObject([
      { passageId: HABITS.id, change: { kind: "remove", id: STRETCH.id } },
    ]);

    first.answer(SAVED);
    await view.rerender(shownHabits(SKETCH));

    await expect.element(page.getByRole(...named("link", SKETCH.text))).toHaveFocus();

    const last = holdAction(vi.mocked(changeTaskAction));
    await removeFromMenu(SKETCH);
    await last.called;
    await view.rerender(shownHabits());
    last.answer(SAVED);

    await expect.element(page.getByRole(...named("button", t("taskWords.addTask")))).toHaveFocus();
    await expect
      .element(page.getByRole(...named("region", t("passages.kinds.habit"))))
      .not.toBeInTheDocument();
  });

  test("the handle and the menu stay beside the name on the narrowest phone", async () => {
    await setViewport(NARROWEST_VIEWPORT);
    const long = habit("Pneumonoultramicroscopicsilicovolcanoconiosis", 1, [1, 3, 5]);
    await renderInSite(inPageFrame(shownHabits(long)));
    const words = await boxOf(page.getByRole(...named("link", long.text)));
    const handle = await boxOf(handleOf(long));
    const menu = await boxOf(menuOf(long));

    expect(handle.left).toBeGreaterThanOrEqual(words.right);
    expect(menu.left).toBeGreaterThanOrEqual(handle.right);
    expect(handle.top).toBeLessThan(words.bottom);
    await expect(smallTargets()).resolves.toStrictEqual([]);
  });
});
