import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { pasteText } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGrimoireId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Task } from "@/domain/features/passages/task.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const PASSAGE = samplePassage({
  id: samplePassageId(),
  name: "Errands",
});
const status = page.getByRole("status").filter({ hasText: "split into" });
const SHOP = "Buy flour, yeast and salt";
const SHOP_TASK = sampleTask({ id: sampleTaskId(), text: SHOP });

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

function actions(): Locator {
  return page
    .getByRole("listitem")
    .filter({ hasText: SHOP })
    .getByRole(...named("button", PASSAGES_COPY.actions(SHOP)));
}

async function openSplit(): Promise<Locator> {
  await actions().click();
  await page.getByRole(...named("menuitem", PASSAGES_COPY.split.title)).click();
  return page.getByRole(...named("dialog", PASSAGES_COPY.split.title));
}

function part(number: number): Locator {
  return page.getByRole(...named("textbox", PASSAGES_COPY.split.part(number)));
}

function field(number: number): HTMLInputElement {
  const input = part(number).element();
  if (!(input instanceof HTMLInputElement)) {
    throw new TypeError(`Task ${number} is not a text field`);
  }
  return input;
}

// Where the caret or the selection of a part starts and ends.
function selection(number: number): (number | null)[] {
  const { selectionStart, selectionEnd } = field(number);
  return [selectionStart, selectionEnd];
}

// Lines of text, from "Line 1".
function lines(count: number): string {
  return Array.from({ length: count }, (_, index) => `Line ${index + 1}`).join(
    "\n",
  );
}

describe("the Split dialog", () => {
  test("shows the task on Split, takes a part for each new task and saves them", async () => {
    vi.mocked(changeTaskAction).mockResolvedValue(
      savedWithHistory(GRIMOIRE_ID, PASSAGE.id, 1),
    );
    await renderInSite(passage([SHOP_TASK]));

    const dialog = await openSplit();

    await expect.element(dialog.getByText(SHOP)).toBeVisible();
    await expect.element(part(1)).toHaveFocus();
    await expect.element(part(2)).toHaveValue("");
    await expect.element(part(3)).not.toBeInTheDocument();

    await part(1).fill("Buy flour");
    await part(2).fill("Buy yeast");
    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.addPart))
      .click();

    await expect.element(part(3)).toHaveFocus();

    await userEvent.keyboard("Buy salt");
    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.submit(3)))
      .click();

    expect(changeTaskAction).toHaveBeenCalledWith({
      grimoireId: GRIMOIRE_ID,
      passageId: PASSAGE.id,
      change: {
        kind: "split",
        id: SHOP_TASK.id,
        texts: ["Buy flour", "Buy yeast", "Buy salt"],
      },
    });
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(actions()).toHaveFocus();
    await expect.element(status).toHaveTextContent("Task split into 3 tasks.");
  });

  test("a second press while the split saves sends nothing", async () => {
    const split = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(passage([SHOP_TASK]));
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
    await renderInSite(passage([SHOP_TASK]));
    await openSplit();
    pasteText(part(1), "Buy flour\n\nBuy yeast\nBuy salt");

    await expect.element(part(1)).toHaveValue("Buy flour");
    await expect.element(part(2)).toHaveValue("Buy yeast");
    await expect.element(part(3)).toHaveValue("Buy salt");
    await expect.element(part(3)).toHaveFocus();
  });

  test("pasting several lines keeps the text around the cursor", async () => {
    await renderInSite(passage([SHOP_TASK]));
    await openSplit();
    await part(1).fill("Call the old bank today");
    await part(2).fill("Buy salt");
    field(1).setSelectionRange("Call the ".length, "Call the old bank".length);
    pasteText(part(1), "dentist \n  Buy flour\nBuy yeast");

    await expect.element(part(1)).toHaveValue("Call the dentist");
    await expect.element(part(2)).toHaveValue("Buy flour");
    await expect.element(part(3)).toHaveValue("Buy yeast today");
    await expect.element(part(4)).toHaveValue("Buy salt");
    await expect.element(part(3)).toHaveFocus();
    expect(selection(3)).toStrictEqual([
      "Buy yeast".length,
      "Buy yeast".length,
    ]);
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  });

  test("pasting more lines than fit keeps every part's text and says how many were left out", async () => {
    await renderInSite(passage([SHOP_TASK]));
    await openSplit();
    await part(1).fill("Call now");
    await part(2).fill("Buy salt");
    field(1).setSelectionRange("Call".length, "Call".length);
    pasteText(part(1), lines(20));

    await expect.element(part(1)).toHaveValue("CallLine 1");
    await expect.element(part(19)).toHaveValue("Line 19 now");
    await expect.element(part(19)).toHaveFocus();
    expect(selection(19)).toStrictEqual(["Line 19".length, "Line 19".length]);
    await expect.element(part(20)).toHaveValue("Buy salt");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "1 pasted line wasn’t added. You can split a task into at most 20 tasks.",
      );

    // Only the first line fits now, in the part itself.
    field(2).setSelectionRange(0, 0);
    pasteText(part(2), lines(3));

    await expect.element(part(2)).toHaveValue("Line 1Line 2");
    await expect.element(part(2)).toHaveFocus();
    expect(selection(2)).toStrictEqual(["Line 1".length, "Line 1".length]);
    await expect.element(part(20)).toHaveValue("Buy salt");
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "2 pasted lines weren’t added. You can split a task into at most 20 tasks.",
      );
  });

  test("a refused split says why in the dialog and keeps the parts", async () => {
    const reason = "“Buy flour” is already in this passage.";
    vi.mocked(changeTaskAction).mockResolvedValueOnce({
      kind: "problem",
      text: reason,
    });
    await renderInSite(passage([SHOP_TASK]));
    const dialog = await openSplit();
    await part(1).fill("Buy flour");
    await part(2).fill("Buy yeast");
    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.submit(2)))
      .click();

    await expect.element(dialog.getByRole("alert")).toHaveTextContent(reason);
    await expect.element(part(1)).toHaveValue("Buy flour");
    await expect.element(part(2)).toHaveValue("Buy yeast");
  });

  test("a split of a task that is gone says why in the dialog, then leaves focus on the add field", async () => {
    const split = holdAction(vi.mocked(changeTaskAction));
    const view = await renderInSite(passage([SHOP_TASK]));
    const dialog = await openSplit();
    await part(1).fill("Buy flour");
    await part(2).fill("Buy yeast");
    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.submit(2)))
      .click();
    await split.called;
    // The refusal redraws the page without the task.
    await view.rerender(passage([]));
    split.answer({
      kind: "problem",
      text: PASSAGES_COPY.changeProblems.missing,
    });

    await expect
      .element(dialog.getByRole("alert"))
      .toHaveTextContent(PASSAGES_COPY.changeProblems.missing);

    await dialog.getByRole(...named("button", PASSAGES_COPY.cancel)).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(page.getByRole(...named("textbox", PASSAGES_COPY.addTask)))
      .toHaveFocus();
  });

  test("removing the first part leaves focus on the part that takes its place", async () => {
    await renderInSite(passage([SHOP_TASK]));
    const dialog = await openSplit();
    await part(2).fill("Buy yeast");
    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.addPart))
      .click();

    await expect.element(part(3)).toHaveFocus();

    await dialog
      .getByRole(...named("button", PASSAGES_COPY.split.removePart(1)))
      .click();

    await expect.element(part(3)).not.toBeInTheDocument();
    await expect.element(part(1)).toHaveValue("Buy yeast");
    await expect.element(part(1)).toHaveFocus();
  });
});
