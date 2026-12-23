import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { TASK_EDIT_COPY } from "@/copy/features/passages/task-edit.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import {
  grimoireIdFixture,
  passageIdFixture,
  taskIdFixture,
} from "../../../../support/id-fixtures.ts";
import {
  boxOf,
  NARROWEST_VIEWPORT,
  setViewport,
} from "../../../../support/stable/browser.ts";
import { named } from "../../../../support/stable/named.ts";
import { inPageFrame } from "../../../app/page-frame-test-kit.tsx";
import {
  measureTargets,
  pagePassageWidth,
  smallTargets,
} from "../../../touch-targets-test-kit.ts";

const GRIMOIRE_ID = grimoireIdFixture();
const PASSAGE: Passage = {
  id: passageIdFixture(),
  position: 0,
  name: "Morning",
  type: "task",
  version: 3,
};
const STRETCH = "Stretch for ten minutes";

function passage(
  contents: readonly Task[],
  shown: Passage = PASSAGE,
): React.JSX.Element {
  return (
    <EditablePassage
      view="page"
      grimoireId={GRIMOIRE_ID}
      passage={shown}
      contents={contents}
      moveGrimoires={[]}
    />
  );
}

describe("tasks", () => {
  afterEach(() => {
    vi.mocked(changeTaskAction).mockReset();
  });

  describe("recurring tasks", () => {
    test("the add box's cadence menu works with the keyboard", {
      tags: ["keyboard-focus"],
    }, async () => {
      await render(passage([]));
      const field = page.getByRole(...named("textbox", PASSAGES_COPY.addTask));
      const oneOff = page.getByRole(
        ...named("button", CADENCE_COPY.menu(CADENCE_COPY.choice(undefined))),
      );
      await field.fill(STRETCH);
      await userEvent.keyboard("{Tab}");
      await userEvent.keyboard("{ArrowDown}");

      await expect
        .element(
          page.getByRole(
            ...named("menuitemradio", CADENCE_COPY.choice(undefined)),
          ),
        )
        .toHaveFocus();
      await expect
        .element(
          page.getByRole(
            ...named("menuitemradio", CADENCE_COPY.choice(undefined)),
          ),
        )
        .toBeChecked();

      await userEvent.keyboard("{Escape}");

      await expect.element(oneOff).toHaveFocus();

      await userEvent.keyboard("{ArrowDown}");

      await expect
        .element(
          page.getByRole(
            ...named("menuitemradio", CADENCE_COPY.choice(undefined)),
          ),
        )
        .toHaveFocus();

      await userEvent.keyboard("{ArrowDown}");

      await expect
        .element(
          page.getByRole(
            ...named("menuitemradio", CADENCE_COPY.repeat("daily")),
          ),
        )
        .toHaveFocus();

      await userEvent.keyboard("{Enter}");

      const daily = page.getByRole(
        ...named("button", CADENCE_COPY.menu(CADENCE_COPY.choice("daily"))),
      );

      await expect.element(daily).toHaveTextContent("Daily");
      await expect.element(field).toHaveFocus();
      await expect.element(field).toHaveValue(STRETCH);

      await daily.click();

      await expect
        .element(
          page.getByRole(
            ...named("menuitemradio", CADENCE_COPY.repeat("daily")),
          ),
        )
        .toBeChecked();
    });
  });

  test("a task's handle and menu stay beside its text on the narrowest phone", async () => {
    await setViewport(NARROWEST_VIEWPORT);
    const text = "Pneumonoultramicroscopicsilicovolcanoconiosis";
    const task: Task = {
      id: taskIdFixture(),
      text,
      taskNumber: 1,
      checkedOff: false,
      recurring: true,
      cadence: "daily",
      createdAt: new Date("2026-11-10T08:00:00Z"),
    };
    await render(inPageFrame(passage([task])));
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
    expect(pagePassageWidth()).toBe(NARROWEST_VIEWPORT.width);
    expect(smallTargets(await measureTargets())).toStrictEqual([]);
  });
});
