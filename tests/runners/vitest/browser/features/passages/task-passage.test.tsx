import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import {
  boxOf,
  setViewport,
  tabForward,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  measureTargets,
  smallTargets,
} from "#tests/runners/vitest/browser/shared/touch-targets-test-kit.ts";
import {
  sampleGrimoireId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { containing, named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { TASK_LINE_MAX } from "@/constants/features/passages/passages.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { TASK_EDIT_COPY } from "@/copy/features/passages/task-edit.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const TASKS: Passage = {
  id: samplePassageId(),
  name: "Tasks",
  type: "task",
};
const ERRANDS: Passage = {
  id: samplePassageId(),
  name: "Errands",
  type: "task",
};
const PASSPORT = "Renew the passport";
const DENTIST = "Book the dentist";
const INK = "Order printer ink";
const ANOTHER_PAGE = "Another page";

function task(
  text: string,
  taskNumber: number,
  more: Partial<Task> = {},
): Task {
  return {
    id: sampleTaskId(),
    text,
    taskNumber,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    createdAt: new Date("2026-11-10T08:00:00Z"),
    ...more,
  };
}

// Renewing the passport and booking the dentist are open; the ink is done.
const TASKS_SHOWN = [PASSPORT, DENTIST, INK].map((text, index) =>
  task(text, index + 1, { checkedOff: text === INK }),
);

function shownPassage(contents: readonly Task[]): JSX.Element {
  return (
    <EditablePassage
      view="page"
      grimoireId={GRIMOIRE_ID}
      passage={TASKS}
      contents={contents}
      moveGrimoires={[
        {
          id: GRIMOIRE_ID,
          name: "Travel",
          active: true,
          sharing: { kind: "private" },
          nextTaskNumber: 4,
          passages: [ERRANDS],
        },
      ]}
    />
  );
}

async function renderPage(): Promise<void> {
  await render(shownPassage(TASKS_SHOWN));
}

function rowId(text: string): Task["id"] {
  const shown = TASKS_SHOWN.find((each) => each.text === text);
  if (shown === undefined) {
    throw new Error(`No sample for ${text}`);
  }
  return shown.id;
}

function addBox(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("textbox", PASSAGES_COPY.addTask));
}

function row(text: string): ReturnType<typeof page.getByRole> {
  return page.getByRole("listitem").filter({ hasText: text });
}

describe("a passage's page", () => {
  test("arrow keys reorder a task and leave focus on its handle", async () => {
    const place = holdAction(vi.mocked(changeTaskAction));
    const view = await render(shownPassage(TASKS_SHOWN));
    const handle = page.getByRole(
      ...named("button", REORDER_COPY.reorder(PASSPORT)),
    );
    const tasks = page.getByRole(...named("list", TASKS.name));
    row(PASSPORT).getByRole("checkbox").element().focus();
    await tabForward();
    await tabForward();

    await expect.element(handle).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");

    const ordered = [DENTIST, PASSPORT, INK].flatMap((text) =>
      TASKS_SHOWN.filter((each) => each.text === text),
    );
    const announcement = page.getByText(REORDER_COPY.reordered);

    await expect(place.called).resolves.toStrictEqual([
      {
        grimoireId: GRIMOIRE_ID,
        passageId: TASKS.id,
        change: { kind: "place", id: rowId(PASSPORT), before: undefined },
      },
    ]);

    await view.rerender(shownPassage(ordered));
    place.answer({ kind: "saved" });

    await expect.element(announcement).toBeInTheDocument();
    await expect
      .element(page.getByRole(...named("button", SITE_COPY.closeNotification)))
      .not.toBeInTheDocument();
    await expect
      .poll(() =>
        tasks
          .getByRole("listitem")
          .elements()
          .map((each) => each.textContent),
      )
      .toStrictEqual([
        expect.stringContaining(DENTIST),
        expect.stringContaining(PASSPORT),
      ]);
    await expect
      .element(
        tasks.getByRole(...named("button", REORDER_COPY.reorder(DENTIST))),
      )
      .toBeVisible();
    await expect.element(handle).toHaveFocus();
  });

  test("adds the text as a new task on Enter and empties the box", async () => {
    const add = holdAction(vi.mocked(changeTaskAction));
    await renderPage();
    await addBox().fill("Call the bank");
    await userEvent.keyboard("{Enter}");

    await expect(add.called).resolves.toStrictEqual([
      {
        grimoireId: GRIMOIRE_ID,
        passageId: TASKS.id,
        change: { kind: "add", text: "Call the bank" },
      },
    ]);
    expect(changeTaskAction).toHaveBeenCalledTimes(1);

    add.answer(savedWithHistory(GRIMOIRE_ID, TASKS.id, 1));

    await expect.element(addBox()).toHaveValue("");
    await expect
      .element(page.getByText("Added “Call the bank” to Tasks."))
      .toBeVisible();
  });

  test("keeps a task typed while the one before it saves", async () => {
    const add = holdAction(vi.mocked(changeTaskAction));
    await renderPage();
    await addBox().fill("Call the bank");
    await userEvent.keyboard("{Enter}");
    await add.called;
    await addBox().fill("Water the plants");
    add.answer(savedWithHistory(GRIMOIRE_ID, TASKS.id, 1));

    await expect
      .element(page.getByText("Added “Call the bank” to Tasks."))
      .toBeVisible();
    await expect.element(addBox()).toHaveValue("Water the plants");
  });

  test("a second press while an edit saves sends nothing", async () => {
    const edit = holdAction(vi.mocked(changeTaskAction));
    await renderPage();
    await page
      .getByRole(
        ...named(
          "button",
          TASK_EDIT_COPY.edit(PASSAGES_COPY.editTask, DENTIST),
        ),
      )
      .click();
    const dialog = page.getByRole(...named("dialog", PASSAGES_COPY.editTask));
    await dialog
      .getByRole(...named("textbox", PASSAGES_COPY.task))
      .fill("Call the dentist");
    await dialog
      .getByRole(...named("button", PASSAGES_COPY.saveEdit))
      .dblClick();
    await edit.called;

    expect(changeTaskAction).toHaveBeenCalledTimes(1);

    edit.answer(savedWithHistory(GRIMOIRE_ID, TASKS.id, 1));

    await expect.element(dialog).not.toBeInTheDocument();
    expect(changeTaskAction).toHaveBeenCalledTimes(1);
  });

  test("tells the user that Undo undid the change after they leave the passage", async () => {
    vi.mocked(changeTaskAction).mockResolvedValueOnce(
      savedWithHistory(GRIMOIRE_ID, TASKS.id, 1),
    );
    const view = await render(shownPassage(TASKS_SHOWN));
    await addBox().fill("Call the bank");
    await userEvent.keyboard("{Enter}");
    const undo = page.getByRole(...named("button", PASSAGES_COPY.undo));

    await expect.element(undo).toBeVisible();

    await view.rerender(<p>{ANOTHER_PAGE}</p>);

    await expect.element(addBox()).not.toBeInTheDocument();

    const undone = holdAction(vi.mocked(changeTaskAction));
    await undo.click();
    await undone.called;
    undone.answer({ kind: "saved" });

    await expect
      .element(page.getByText(PASSAGES_COPY.undoneChange))
      .toBeVisible();
  });

  test("keeps the whole of a text that is too long, and says what the limit is", async () => {
    await renderPage();
    const text = "a".repeat(TASK_LINE_MAX + 1);
    await addBox().fill(text);
    await userEvent.keyboard("{Enter}");

    await expect
      .element(addBox())
      .toHaveAccessibleDescription(
        containing(PASSAGES_COPY.changeProblems["invalid-text"]),
      );
    await expect.element(addBox()).toHaveValue(text);
  });

  test("refuses a task the passage already has, says why and keeps the text", async () => {
    await renderPage();
    await addBox().fill(DENTIST);
    await userEvent.keyboard("{Enter}");

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(`“${DENTIST}” is already in this passage.`);
    await expect.element(addBox()).toHaveValue(DENTIST);
    expect(changeTaskAction).not.toHaveBeenCalled();
  });

  test("a task that the server refuses keeps its text, with the reason on its field until the next try", async () => {
    const reason = "The grimoire is deleted. Restore it, then try again.";
    vi.mocked(changeTaskAction).mockResolvedValueOnce({
      kind: "problem",
      text: reason,
    });
    await renderPage();
    await addBox().fill("Call the bank");
    await userEvent.keyboard("{Enter}");

    await expect.element(addBox()).toHaveAccessibleDescription(reason);
    await expect.element(addBox()).toBeInvalid();
    await expect.element(addBox()).toHaveValue("Call the bank");
    // The field alone says it, so it is announced once.
    expect(page.getByText(reason).elements()).toHaveLength(1);

    vi.mocked(changeTaskAction).mockResolvedValueOnce(
      savedWithHistory(GRIMOIRE_ID, TASKS.id, 1),
    );
    await userEvent.keyboard("{Enter}");

    await expect.element(addBox()).toHaveValue("");
    await expect.element(addBox()).toBeValid();
  });

  test("a task's handle and menu stay beside its text on the narrowest phone", async () => {
    await setViewport(NARROWEST_VIEWPORT);
    const text = "Pneumonoultramicroscopicsilicovolcanoconiosis";
    await render(
      inPageFrame(shownPassage([task(text, 1, { recurring: true })])),
    );
    const words = await boxOf(
      page.getByRole(
        ...named("button", TASK_EDIT_COPY.edit(PASSAGES_COPY.editTask, text)),
      ),
    );
    const handle = await boxOf(
      page.getByRole(...named("button", REORDER_COPY.reorder(text))),
    );
    const menu = await boxOf(
      page.getByRole(...named("button", PASSAGES_COPY.actions(text))),
    );

    expect(handle.left).toBeGreaterThanOrEqual(words.right);
    expect(menu.left).toBeGreaterThanOrEqual(handle.right);
    expect(menu.top).toBe(words.top);
    expect(smallTargets(await measureTargets())).toStrictEqual([]);
  });
});
