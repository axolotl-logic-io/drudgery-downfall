import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { shownCollection } from "#tests/runners/vitest/browser/shared/goal-contents-test-kit.tsx";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import type { Task } from "@/domain/features/passages/task.ts";

const GOAL_ID = sampleGoalId();
const TASKS = samplePassage({
  id: samplePassageId(),
  name: "Tasks",
});
const PASSPORT = "Renew the passport";
const DENTIST = "Book the dentist";
const INK = "Order printer ink";
const SAVED = savedWithHistory(GOAL_ID, TASKS.id, 1);

const EVERY_TASK = [
  sampleTask({ id: sampleTaskId(), text: PASSPORT }),
  sampleTask({ id: sampleTaskId(), text: DENTIST }),
  sampleTask({ id: sampleTaskId(), text: INK, checkedOff: true }),
];

function tasksOf(...texts: readonly string[]): readonly Task[] {
  return EVERY_TASK.filter(({ text }) => texts.includes(text));
}

const TASKS_SHOWN = tasksOf(PASSPORT, DENTIST, INK);

function shownPassage(contents: readonly Task[]): JSX.Element {
  return shownCollection({ goalId: GOAL_ID, passage: TASKS, contents });
}

function addButton(): Locator {
  return page.getByRole(...named("button", t("taskWords.addTask")));
}

function row(text: string): Locator {
  return page.getByRole("listitem").filter({ hasText: text });
}

function checkbox(text: string): Locator {
  return row(text).getByRole("checkbox");
}

function actionsButton(text: string): Locator {
  return row(text).getByRole(...named("button", t("passages.actions", { text })));
}

function toggled(contents: readonly Task[], text: string): readonly Task[] {
  return contents.map((each) =>
    each.text === text ? { ...each, checkedOff: !each.checkedOff } : each,
  );
}

async function removeFromMenu(text: string): Promise<void> {
  actionsButton(text).element().focus();
  await userEvent.keyboard("{Enter}");
  const remove = await page
    .getByRole(...named("menuitem", t("taskWords.removeTask")))
    .findElement();
  remove.focus();
  await userEvent.keyboard("{Enter}");
}

describe("focus after a task leaves its group", () => {
  test.for([
    {
      name: "checking off a task focuses the next open task's checkbox",
      contents: [PASSPORT, DENTIST, INK],
      toggle: PASSPORT,
      focused: () => checkbox(DENTIST),
    },
    {
      name: "checking off the last open task in the list focuses the one before it",
      contents: [PASSPORT, DENTIST, INK],
      toggle: DENTIST,
      focused: () => checkbox(PASSPORT),
    },
    {
      name: "checking off the only open task focuses the button that adds one",
      contents: [DENTIST, INK],
      toggle: DENTIST,
      focused: addButton,
    },
  ])("$name", async ({ contents, toggle, focused }) => {
    const shown = tasksOf(...contents);
    const check = holdAction(vi.mocked(changeTaskAction));
    const view = await renderInSite(shownPassage(shown));
    checkbox(toggle).element().focus();
    await userEvent.keyboard(" ");
    await check.called;

    check.answer(SAVED);
    await view.rerender(shownPassage(toggled(shown, toggle)));

    await expect.element(focused()).toHaveFocus();
  });

  test("a refused check-off shows the task again and leaves focus on the next one", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(shownPassage(TASKS_SHOWN));
    checkbox(PASSPORT).element().focus();
    await userEvent.keyboard(" ");
    await check.called;
    check.answer({ kind: "problem" });

    await expect.element(page.getByText(t("passages.changeFailed"))).toBeVisible();
    await expect.element(checkbox(PASSPORT)).not.toBeChecked();
    await expect.element(checkbox(DENTIST)).toHaveFocus();
  });

  test("focus that the user moved while a check-off saves stays there", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    const view = await renderInSite(shownPassage(TASKS_SHOWN));
    checkbox(PASSPORT).element().focus();
    await userEvent.keyboard(" ");
    await check.called;
    addButton().element().focus();
    check.answer(SAVED);
    await view.rerender(shownPassage(toggled(TASKS_SHOWN, PASSPORT)));

    await expect.element(row(PASSPORT)).not.toBeInTheDocument();
    await expect.element(addButton()).toHaveFocus();
  });

  test("removing a task focuses the next task's checkbox", async () => {
    const remove = holdAction(vi.mocked(changeTaskAction));
    const view = await renderInSite(shownPassage(TASKS_SHOWN));
    await removeFromMenu(PASSPORT);
    await remove.called;
    remove.answer(SAVED);
    await view.rerender(shownPassage(tasksOf(DENTIST, INK)));

    await expect.element(row(PASSPORT)).not.toBeInTheDocument();
    await expect.element(checkbox(DENTIST)).toHaveFocus();
  });

  test("removing the only task focuses the button that adds one", async () => {
    const remove = holdAction(vi.mocked(changeTaskAction));
    const view = await renderInSite(shownPassage(tasksOf(PASSPORT)));
    await removeFromMenu(PASSPORT);
    await remove.called;
    await view.rerender(shownPassage([]));
    remove.answer(SAVED);

    await expect.element(row(PASSPORT)).not.toBeInTheDocument();
    await expect.element(addButton()).toHaveFocus();
  });

  test("a refused removal gives focus back to the task's actions", async () => {
    const remove = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(shownPassage(TASKS_SHOWN));
    await removeFromMenu(PASSPORT);
    await remove.called;

    await expect.element(actionsButton(PASSPORT)).toBeDisabled();
    await expect.element(actionsButton(PASSPORT)).not.toHaveFocus();

    remove.answer({ kind: "problem" });

    await expect.element(page.getByText(t("passages.changeFailed"))).toBeVisible();
    await expect.element(actionsButton(PASSPORT)).toHaveFocus();
  });
});
