import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { shownCollection } from "#tests/runners/vitest/browser/shared/goal-contents-test-kit.tsx";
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

const GOAL_ID = sampleGoalId();
const TASKS = samplePassage({
  id: samplePassageId(),
  name: null,
});
const HABITS = samplePassage({
  id: samplePassageId(),
  name: null,
  type: "habit",
});
const PASSPORT = "Renew the passport";
const DENTIST = "Book the dentist";
const INK = "Order printer ink";
const ANOTHER_PAGE = "Another page";

const TASKS_SHOWN = [PASSPORT, DENTIST, INK].map((text, index) =>
  sampleTask({
    id: sampleTaskId(),
    text,
    taskNumber: index + 1,
    checkedOff: text === INK,
  }),
);

function shownPassage(contents: readonly Task[]): JSX.Element {
  return shownCollection({
    goalId: GOAL_ID,
    passage: TASKS,
    contents,
    moveGoals: [
      {
        id: GOAL_ID,
        name: "Travel",
        active: true,
        sharing: { kind: "private" },
        nextTaskNumber: 4,
        passages: [TASKS, HABITS],
        labels: [],
      },
    ],
  });
}

async function renderPage(): Promise<void> {
  await renderInSite(shownPassage(TASKS_SHOWN));
}

function rowId(text: string): Task["id"] {
  const shown = TASKS_SHOWN.find((each) => each.text === text);
  if (shown === undefined) {
    throw new Error(`No sample for ${text}`);
  }
  return shown.id;
}

function row(text: string): Locator {
  return page.getByRole("listitem").filter({ hasText: text });
}

describe("the one-off tasks of a goal", () => {
  test("arrow keys reorder a task and leave focus on its handle", async () => {
    const place = holdAction(vi.mocked(changeTaskAction));
    const view = await renderInSite(shownPassage(TASKS_SHOWN));
    const handle = page.getByRole(...named("button", t("reorder.reorder", { text: PASSPORT })));
    const tasks = page.getByRole(...named("list", t("passages.kinds.task")));
    row(PASSPORT).getByRole("checkbox").element().focus();
    await userEvent.tab();
    await userEvent.tab();

    await expect.element(handle).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");

    const ordered = [DENTIST, PASSPORT, INK].flatMap((text) =>
      TASKS_SHOWN.filter((each) => each.text === text),
    );
    const announcement = page.getByText(t("reorder.reordered"));

    await expect(place.called).resolves.toStrictEqual([
      {
        goalId: GOAL_ID,
        passageId: TASKS.id,
        change: { kind: "place", id: rowId(PASSPORT), before: undefined },
      },
    ]);

    await view.rerender(shownPassage(ordered));
    place.answer({ kind: "saved" });

    await expect.element(announcement).toBeInTheDocument();
    await expect
      .element(page.getByRole(...named("button", t("site.closeNotification"))))
      .not.toBeInTheDocument();
    await expect
      .poll(() =>
        tasks
          .getByRole("listitem")
          .elements()
          .map((each) => each.textContent),
      )
      .toStrictEqual([expect.stringContaining(DENTIST), expect.stringContaining(PASSPORT)]);
    await expect
      .element(tasks.getByRole(...named("button", t("reorder.reorder", { text: DENTIST }))))
      .toBeVisible();
    await expect.element(handle).toHaveFocus();
  });

  test("a second press while an edit saves sends nothing", async () => {
    const edit = holdAction(vi.mocked(changeTaskAction));
    await renderPage();
    await page.getByRole(...named("button", t("passages.actions", { text: DENTIST }))).click();
    await page.getByRole(...named("menuitem", t("taskWords.editTask"))).click();
    const dialog = page.getByRole(...named("dialog", t("taskWords.editTask")));
    await dialog.getByRole(...named("textbox", t("taskWords.task"))).fill("Call the dentist");
    await dialog.getByRole(...named("button", t("passages.saveEdit"))).dblClick();
    await edit.called;

    expect(changeTaskAction).toHaveBeenCalledTimes(1);

    edit.answer(savedWithHistory(GOAL_ID, TASKS.id, 1));

    await expect.element(dialog).not.toBeInTheDocument();
    expect(changeTaskAction).toHaveBeenCalledTimes(1);
  });

  test("tells the user that Undo undid the change after they leave the goal", async () => {
    vi.mocked(changeTaskAction).mockResolvedValueOnce(savedWithHistory(GOAL_ID, TASKS.id, 1));
    const view = await renderInSite(shownPassage(TASKS_SHOWN));
    await page.getByRole(...named("button", t("passages.actions", { text: DENTIST }))).click();
    await page.getByRole(...named("menuitem", t("taskWords.removeTask"))).click();
    const undo = page.getByRole(...named("button", t("passages.undo")));

    await expect.element(undo).toBeVisible();

    await view.rerender(<p>{ANOTHER_PAGE}</p>);

    await expect.element(row(DENTIST)).not.toBeInTheDocument();

    const undone = holdAction(vi.mocked(changeTaskAction));
    await undo.click();
    await undone.called;
    undone.answer({ kind: "saved" });

    await expect.element(page.getByText(t("passages.undoneChange"))).toBeVisible();
  });

  test("a task's handle and menu stay beside its text on the narrowest phone", async () => {
    await setViewport(NARROWEST_VIEWPORT);
    const text = "Pneumonoultramicroscopicsilicovolcanoconiosis";
    await renderInSite(
      inPageFrame(
        shownPassage([
          sampleTask({
            id: sampleTaskId(),
            text,
            taskNumber: 1,
            recurring: true,
          }),
        ]),
      ),
    );
    const words = await boxOf(page.getByRole(...named("link", text)));
    const handle = await boxOf(page.getByRole(...named("button", t("reorder.reorder", { text }))));
    const menu = await boxOf(page.getByRole(...named("button", t("passages.actions", { text }))));

    expect(handle.left).toBeGreaterThanOrEqual(words.right);
    expect(menu.left).toBeGreaterThanOrEqual(handle.right);
    expect(menu.top).toBe(words.top);
    await expect(smallTargets()).resolves.toStrictEqual([]);
  });
});
