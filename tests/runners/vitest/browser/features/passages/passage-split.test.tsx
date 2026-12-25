import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { pasteText } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGrimoireId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const PASSAGE: Passage = {
  id: samplePassageId(),
  name: "Errands",
  type: "task",
};
const status = page.getByRole("status").filter({ hasText: "split into" });
const SHOP = "Buy flour, yeast and salt";
// Parts beyond the two a split starts with, by number.
const THIRD = 3;

function task(text: string, more: Partial<Task> = {}): Task {
  return {
    id: sampleTaskId(),
    text,
    taskNumber: 1,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    createdAt: new Date("2026-11-10T08:00:00Z"),
    ...more,
  };
}

function passage(contents: readonly Task[]): React.JSX.Element {
  return (
    <EditablePassage
      view="page"
      grimoireId={GRIMOIRE_ID}
      passage={PASSAGE}
      contents={contents}
      moveGrimoires={[]}
    />
  );
}

function actions(): ReturnType<typeof page.getByRole> {
  return page
    .getByRole("listitem")
    .filter({ hasText: SHOP })
    .getByRole(...named("button", PASSAGES_COPY.actions(SHOP)));
}

async function openSplit(): Promise<ReturnType<typeof page.getByRole>> {
  await actions().click();
  await page.getByRole(...named("menuitem", PASSAGES_COPY.split.title)).click();
  return page.getByRole(...named("dialog", PASSAGES_COPY.split.title));
}

function part(number: number): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("textbox", PASSAGES_COPY.split.part(number)));
}

describe("the Split dialog", () => {
  test("shows the task on Split, takes a part for each new task and saves them", async () => {
    vi.mocked(changeTaskAction).mockResolvedValue(
      savedWithHistory(GRIMOIRE_ID, PASSAGE.id, 1),
    );
    const shop = task(SHOP);
    await render(passage([shop]));

    const dialog = await openSplit();

    await expect.element(dialog.getByText(SHOP)).toBeVisible();
    await expect.element(part(1)).toHaveFocus();
    await expect.element(part(2)).toHaveValue("");
    await expect.element(part(THIRD)).not.toBeInTheDocument();

    await part(1).fill("Buy flour");
    await part(2).fill("Buy yeast");
    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.addPart))
      .click();

    await expect.element(part(THIRD)).toHaveFocus();

    await userEvent.keyboard("Buy salt");
    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.submit(THIRD)))
      .click();

    expect(changeTaskAction).toHaveBeenCalledWith({
      grimoireId: GRIMOIRE_ID,
      passageId: PASSAGE.id,
      change: {
        kind: "split",
        id: shop.id,
        texts: ["Buy flour", "Buy yeast", "Buy salt"],
      },
    });
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(actions()).toHaveFocus();
    await expect
      .element(status)
      .toHaveTextContent(`Task split into ${THIRD} tasks.`);
  });

  test("a second press while the split saves sends nothing", async () => {
    const split = holdAction(vi.mocked(changeTaskAction));
    await render(passage([task(SHOP)]));
    const dialog = await openSplit();
    await part(1).fill("Buy flour");
    await part(2).fill("Buy yeast");
    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.submit(2)))
      .dblClick();
    await split.called;

    expect(changeTaskAction).toHaveBeenCalledTimes(1);

    split.answer(savedWithHistory(GRIMOIRE_ID, PASSAGE.id, 1));

    await expect.element(dialog).not.toBeInTheDocument();
    expect(changeTaskAction).toHaveBeenCalledTimes(1);
  });

  test("pasting several lines gives each its own part", async () => {
    await render(passage([task(SHOP)]));
    await openSplit();
    pasteText(part(1), "Buy flour\n\nBuy yeast\nBuy salt");

    await expect.element(part(1)).toHaveValue("Buy flour");
    await expect.element(part(2)).toHaveValue("Buy yeast");
    await expect.element(part(THIRD)).toHaveValue("Buy salt");
    await expect.element(part(THIRD)).toHaveFocus();
  });

  test("removing the first part leaves focus on the part that takes its place", async () => {
    await render(passage([task(SHOP)]));
    const dialog = await openSplit();
    await part(2).fill("Buy yeast");
    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.addPart))
      .click();

    await expect.element(part(THIRD)).toHaveFocus();

    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.removePart(1)))
      .click();

    await expect.element(part(THIRD)).not.toBeInTheDocument();
    await expect.element(part(1)).toHaveValue("Buy yeast");
    await expect.element(part(1)).toHaveFocus();
  });
});
