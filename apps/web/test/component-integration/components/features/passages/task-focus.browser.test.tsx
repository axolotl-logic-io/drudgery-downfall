// A passage's page, in the browser: checking off, unchecking or removing a task
// keeps keyboard focus in its list.

import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { holdAction } from "../../../../support/hold-action-test-kit.ts";
import {
  grimoireIdFixture,
  passageIdFixture,
  taskIdFixture,
} from "../../../../support/id-fixtures.ts";
import { named } from "../../../../support/stable/named.ts";
import { savedWithHistory } from "../../../passages/saved-passage-change-test-kit.ts";

const GRIMOIRE_ID = grimoireIdFixture();
const TASKS: Passage = {
  id: passageIdFixture(),
  position: 0,
  name: "Tasks",
  type: "task",
  version: 3,
};
const PASSPORT = "Renew the passport";
const DENTIST = "Book the dentist";
const INK = "Order printer ink";
const STAMPS = "Buy stamps";
const SAVED = savedWithHistory(GRIMOIRE_ID, TASKS.id, TASKS.version + 1);

function task(text: string, isCheckedOff = false): Task {
  return {
    id: taskIdFixture(),
    text,
    taskNumber: null,
    checkedOff: isCheckedOff,
    recurring: false,
    cadence: "daily",
    createdAt: new Date("2026-11-10T08:00:00Z"),
  };
}

const EVERY_TASK = [
  task(PASSPORT),
  task(DENTIST),
  task(INK, true),
  task(STAMPS, true),
];

function tasksOf(...texts: readonly string[]): readonly Task[] {
  return EVERY_TASK.filter(({ text }) => texts.includes(text));
}

const TASKS_SHOWN = tasksOf(PASSPORT, DENTIST, INK);

function shownPassage(contents: readonly Task[]): JSX.Element {
  return (
    <EditablePassage
      view="page"
      grimoireId={GRIMOIRE_ID}
      passage={TASKS}
      contents={contents}
      moveGrimoires={[]}
    />
  );
}

function addBox(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("textbox", PASSAGES_COPY.addTask));
}

function row(text: string): ReturnType<typeof page.getByRole> {
  return page.getByRole("listitem").filter({ hasText: text });
}

function checkbox(text: string): ReturnType<typeof page.getByRole> {
  return row(text).getByRole("checkbox");
}

function actionsButton(text: string): ReturnType<typeof page.getByRole> {
  return row(text).getByRole(...named("button", PASSAGES_COPY.actions(text)));
}

// The tasks shown, with one checked off or unchecked.
function toggled(contents: readonly Task[], text: string): readonly Task[] {
  return contents.map((each) =>
    each.text === text ? { ...each, checkedOff: !each.checkedOff } : each,
  );
}

// Removes a task from its actions menu, with the keyboard.
async function removeFromMenu(text: string): Promise<void> {
  actionsButton(text).element().focus();
  await userEvent.keyboard("{Enter}");
  const remove = await page
    .getByRole(...named("menuitem", PASSAGES_COPY.removeTask))
    .findElement();
  remove.focus();
  await userEvent.keyboard("{Enter}");
}

describe("focus after a task leaves its group", {
  tags: ["keyboard-focus"],
}, () => {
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
      name: "checking off the only open task focuses the add box",
      contents: [DENTIST, INK],
      toggle: DENTIST,
      focused: addBox,
    },
    {
      name: "unchecking a task focuses the next checked-off task's checkbox",
      contents: [PASSPORT, INK, STAMPS],
      toggle: INK,
      focused: () => checkbox(STAMPS),
    },
    {
      name: "unchecking the only checked-off task focuses the add box",
      contents: [PASSPORT, DENTIST, INK],
      toggle: INK,
      focused: addBox,
    },
  ])("$name", async ({ contents, toggle, focused }) => {
    const shown = tasksOf(...contents);
    const check = holdAction(vi.mocked(changeTaskAction));
    const view = await render(shownPassage(shown));
    checkbox(toggle).element().focus();
    await userEvent.keyboard(" ");
    await check.called;

    await expect.element(checkbox(toggle)).toHaveFocus();

    check.answer(SAVED);
    await view.rerender(shownPassage(toggled(shown, toggle)));

    await expect.element(focused()).toHaveFocus();
  });

  test("a refused check-off leaves focus on its checkbox", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await render(shownPassage(TASKS_SHOWN));
    checkbox(PASSPORT).element().focus();
    await userEvent.keyboard(" ");
    await check.called;
    check.answer({ kind: "problem" });

    await expect
      .element(page.getByText(PASSAGES_COPY.saveFailed))
      .toBeVisible();
    await expect.element(checkbox(PASSPORT)).toHaveFocus();
  });

  test("focus that the user moved while a check-off saves stays there", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    const view = await render(shownPassage(TASKS_SHOWN));
    checkbox(PASSPORT).element().focus();
    await userEvent.keyboard(" ");
    await check.called;
    addBox().element().focus();
    check.answer(SAVED);
    await view.rerender(shownPassage(toggled(TASKS_SHOWN, PASSPORT)));

    await expect.element(checkbox(PASSPORT)).toBeChecked();
    await expect.element(addBox()).toHaveFocus();
  });

  test("removing a task focuses the next task's checkbox", async () => {
    const remove = holdAction(vi.mocked(changeTaskAction));
    const view = await render(shownPassage(TASKS_SHOWN));
    await removeFromMenu(PASSPORT);
    await remove.called;
    remove.answer(SAVED);
    await view.rerender(shownPassage(tasksOf(DENTIST, INK)));

    await expect.element(row(PASSPORT)).not.toBeInTheDocument();
    await expect.element(checkbox(DENTIST)).toHaveFocus();
  });

  test("removing the only task focuses the add box", async () => {
    const remove = holdAction(vi.mocked(changeTaskAction));
    const view = await render(shownPassage(tasksOf(PASSPORT)));
    await removeFromMenu(PASSPORT);
    await remove.called;
    await view.rerender(shownPassage([]));
    remove.answer(SAVED);

    await expect.element(row(PASSPORT)).not.toBeInTheDocument();
    await expect.element(addBox()).toHaveFocus();
  });

  test("a refused removal gives focus back to the task's actions", async () => {
    const remove = holdAction(vi.mocked(changeTaskAction));
    await render(shownPassage(TASKS_SHOWN));
    await removeFromMenu(PASSPORT);
    await remove.called;

    await expect.element(actionsButton(PASSPORT)).toBeDisabled();
    await expect.element(actionsButton(PASSPORT)).not.toHaveFocus();

    remove.answer({ kind: "problem" });

    await expect
      .element(page.getByText(PASSAGES_COPY.saveFailed))
      .toBeVisible();
    await expect.element(actionsButton(PASSPORT)).toHaveFocus();
  });
});
