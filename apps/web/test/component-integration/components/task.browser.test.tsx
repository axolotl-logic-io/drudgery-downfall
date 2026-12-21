import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeTaskAction } from "@/actions/passages/task-actions.ts";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { named } from "../../support/stable/named.ts";

const GRIMOIRE_ID = grimoireIdFixture();
const PASSAGE: Passage = {
  id: PASSAGE_ID.parse(crypto.randomUUID()),
  position: 0,
  name: "Morning",
  type: "task",
  version: 3,
};
const STRETCH = "Stretch for ten minutes";

function list(
  contents: readonly Task[],
  shown: Passage = PASSAGE,
): React.JSX.Element {
  return (
    <EditablePassage
      view="page"
      questId={GRIMOIRE_ID}
      list={shown}
      contents={contents}
      moveGrimoires={[]}
    />
  );
}

describe("list items", () => {
  afterEach(() => {
    vi.mocked(changeTaskAction).mockReset();
  });

  describe("use_case_recurring_tasks", () => {
    test("the add box's cadence menu works with the keyboard", {
      tags: ["keyboard-focus"],
    }, async () => {
      await render(list([]));
      const field = page.getByRole(...named("textbox", PASSAGES_COPY.addTask));
      const oneOff = page.getByRole(...named("button", "Repeat: One-off"));
      await field.fill(STRETCH);
      await userEvent.keyboard("{Tab}");
      await userEvent.keyboard("{ArrowDown}");

      await expect
        .element(page.getByRole(...named("menuitemradio", "One-off")))
        .toHaveFocus();
      await expect
        .element(page.getByRole(...named("menuitemradio", "One-off")))
        .toBeChecked();

      await userEvent.keyboard("{Escape}");

      await expect.element(oneOff).toHaveFocus();

      await userEvent.keyboard("{ArrowDown}");

      await expect
        .element(page.getByRole(...named("menuitemradio", "One-off")))
        .toHaveFocus();

      await userEvent.keyboard("{ArrowDown}");

      await expect
        .element(page.getByRole(...named("menuitemradio", "Repeat daily")))
        .toHaveFocus();

      await userEvent.keyboard("{Enter}");

      const daily = page.getByRole(...named("button", "Repeat: Daily"));

      await expect.element(daily).toHaveTextContent("Daily");
      await expect.element(field).toHaveFocus();
      await expect.element(field).toHaveValue(STRETCH);

      await daily.click();

      await expect
        .element(page.getByRole(...named("menuitemradio", "Repeat daily")))
        .toBeChecked();
    });
  });
});
