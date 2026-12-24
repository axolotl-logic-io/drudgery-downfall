import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  DONE_TASK,
  FIRST_TASK,
  mockGrimoireOverview,
  PHRASE,
  PHRASES,
  TASKS,
} from "#tests/runners/vitest/browser/shared/grimoire-overview-test-kit.ts";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { boxOf } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  SKETCH,
  SKETCH_ID,
  STRETCH,
} from "#tests/runners/vitest/browser/shared/streak-grimoire-samples.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import {
  openGrimoirePage,
  setUpGrimoirePage,
} from "./render-grimoire-page-test-kit.tsx";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);
vi.mock(
  import("@/server/features/experience/experience-reads.ts"),
  () =>
    import("#tests/runners/vitest/browser/shared/experience-reads-test-kit.ts"),
);
vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);
vi.mock(import("next/server"), () => ({
  connection: (): Promise<void> => Promise.resolve(),
}));

describe("grimoire Overview", () => {
  beforeEach(setUpGrimoirePage);

  function tasks(): ReturnType<typeof page.getByRole> {
    return page.getByRole(...named("region", TASKS.name));
  }

  describe("the dialog that adds a task to a pinned passage", () => {
    const Adder = GRIMOIRE_OVERVIEW_COPY.adder;
    const TasksAdd = GRIMOIRE_OVERVIEW_COPY.addTo(TASKS.name);

    function opener(): ReturnType<typeof page.getByRole> {
      return tasks().getByRole(...named("button", TasksAdd));
    }

    function dialog(): ReturnType<typeof page.getByRole> {
      return page.getByRole(...named("dialog", TasksAdd));
    }

    function field(): ReturnType<typeof page.getByRole> {
      return dialog().getByRole(...named("textbox", Adder.text));
    }

    beforeEach(() => {
      mockGrimoireOverview();
      vi.mocked(changeTaskAction)
        .mockReset()
        .mockResolvedValue(
          savedWithHistory(FOX_GRIMOIRE.id, TASKS.id, TASKS.version + 1),
        );
    });

    test("opens on an empty field, adds the task, closes and offers Undo and Redo in its passage", async () => {
      await openGrimoirePage();
      await opener().click();

      await expect.element(field()).toHaveFocus();
      await expect.element(field()).toHaveValue("");

      await field().fill("Read a chapter aloud");
      await userEvent.keyboard("{Enter}");

      expect(changeTaskAction).toHaveBeenLastCalledWith({
        grimoireId: FOX_GRIMOIRE.id,
        passageId: TASKS.id,
        change: { kind: "add", text: "Read a chapter aloud" },
      });
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect.element(opener()).toHaveFocus();
      await expect
        .element(page.getByText(PASSAGES_COPY.savedChange))
        .toBeVisible();

      const redoVersion = TASKS.version + 2;
      vi.mocked(changeTaskAction).mockResolvedValueOnce(
        savedWithHistory(FOX_GRIMOIRE.id, TASKS.id, redoVersion, "redo"),
      );
      await page.getByRole(...named("button", PASSAGES_COPY.undo)).click();

      expect(changeTaskAction).toHaveBeenLastCalledWith({
        grimoireId: FOX_GRIMOIRE.id,
        passageId: TASKS.id,
        change: { kind: "undo", version: TASKS.version + 1 },
      });

      await expect
        .element(page.getByText(PASSAGES_COPY.undoneChange))
        .toBeVisible();

      vi.mocked(changeTaskAction).mockResolvedValueOnce(
        savedWithHistory(FOX_GRIMOIRE.id, TASKS.id, redoVersion + 1),
      );
      await page.getByRole(...named("button", PASSAGES_COPY.redo)).click();

      expect(changeTaskAction).toHaveBeenLastCalledWith({
        grimoireId: FOX_GRIMOIRE.id,
        passageId: TASKS.id,
        change: { kind: "redo", version: redoVersion },
      });
      await expect
        .element(page.getByRole(...named("button", PASSAGES_COPY.undo)))
        .toBeVisible();
    });
  });

  describe("checked-off tasks in a pinned passage", () => {
    function checkboxOf(text: string): ReturnType<typeof page.getByRole> {
      return tasks()
        .getByRole("listitem")
        .filter({ hasText: text })
        .getByRole("checkbox");
    }

    beforeEach(() => {
      mockGrimoireOverview();
      vi.mocked(changeTaskAction).mockReset();
    });

    test("keeps a checked-off recurring task in place, hides a checked-off one-off task and counts only open tasks", async () => {
      await openGrimoirePage();

      await expect.element(checkboxOf(STRETCH)).toBeChecked();
      await expect
        .element(tasks().getByText(DONE_TASK.text))
        .not.toBeInTheDocument();

      // Sketch and the four open one-off tasks.
      const openTasks = 5;

      await expect
        .element(
          tasks().getByText(
            GRIMOIRE_OVERVIEW_COPY.passageSize("task", openTasks),
          ),
        )
        .toBeVisible();

      const check = holdAction(vi.mocked(changeTaskAction));
      checkboxOf(SKETCH).element().focus();
      await userEvent.keyboard(" ");

      await expect(check.called).resolves.toStrictEqual([
        {
          grimoireId: FOX_GRIMOIRE.id,
          passageId: TASKS.id,
          change: { kind: "check", id: SKETCH_ID, checkedOff: true },
        },
      ]);

      // While the check-off saves, the task shows checked where it was.
      const sketch = checkboxOf(SKETCH);

      await expect.element(sketch).toBeChecked();
      await expect.element(sketch).toHaveFocus();

      check.answer(
        savedWithHistory(FOX_GRIMOIRE.id, TASKS.id, TASKS.version + 1),
      );
    });
  });

  describe("dragging a task to another pinned passage", () => {
    function handleOf(task: Task): ReturnType<typeof page.getByRole> {
      return tasks().getByRole(
        ...named("button", REORDER_COPY.reorder(task.text)),
      );
    }

    beforeEach(() => {
      mockGrimoireOverview();
      vi.mocked(changeTaskAction).mockReset();
    });

    test("drops a task on a task in another pinned passage, just before it", async () => {
      const move = holdAction(vi.mocked(changeTaskAction));
      await openGrimoirePage();
      const phrase = page
        .getByRole(...named("region", PHRASES.name))
        .getByRole("listitem")
        .filter({ hasText: PHRASE.text });
      const { width } = await boxOf(phrase);

      await userEvent.dragAndDrop(handleOf(FIRST_TASK), phrase, {
        force: true,
        targetPosition: { x: width / 2, y: 2 },
      });

      await expect(move.called).resolves.toStrictEqual([
        {
          grimoireId: FOX_GRIMOIRE.id,
          passageId: TASKS.id,
          change: {
            kind: "move",
            id: FIRST_TASK.id,
            destination: PHRASES.id,
            before: PHRASE.id,
          },
        },
      ]);

      move.answer({ kind: "saved" });

      await expect
        .element(page.getByText(REORDER_COPY.moved))
        .toBeInTheDocument();
    });
  });
});
