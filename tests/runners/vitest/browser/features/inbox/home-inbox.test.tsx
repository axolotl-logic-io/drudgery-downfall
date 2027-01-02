import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  AWAKE,
  button,
  checkbox,
  homeInbox,
  sketch,
  TWO_AWAKE,
} from "#tests/runners/vitest/browser/shared/inbox-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  LAPTOP_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  FERN,
  SKETCH,
  SKETCH_ID,
  STREAK_GOAL,
} from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { smallTargets } from "#tests/shared/touch-targets-test-kit.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";

function row(text: string): Locator {
  return page.getByRole("row").filter({ hasText: text });
}

function actionsButton(text: string): Locator {
  return button(t("passages.actions", { text }));
}

function closeNotification(): Locator {
  return button(t("site.closeNotification"));
}

// A phone has Snooze in the menu of each item.
beforeEach(async () => {
  await setViewport(LAPTOP_VIEWPORT);
});

describe("the Inbox on Home", () => {
  test("snoozing a task hides it at once, and Undo ends the snooze", async () => {
    const snooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderInSite(homeInbox(AWAKE));
    await button(t("inbox.snoozeTask", { text: SKETCH })).click();

    await expect.element(page.getByText(t("inbox.empty"))).toBeVisible();
    await expect(snooze.called).resolves.toStrictEqual([
      { kind: "snooze", goalId: STREAK_GOAL.id, id: SKETCH_ID, snoozed: true },
    ]);

    const undo = holdAction(vi.mocked(changeSnoozesAction));
    snooze.answer({ kind: "saved" });

    await expect.element(page.getByText(t("inbox.snoozed", { text: SKETCH }))).toBeVisible();

    await button(t("passages.undo")).click();

    await expect(undo.called).resolves.toStrictEqual([
      { kind: "snooze", goalId: STREAK_GOAL.id, id: SKETCH_ID, snoozed: false },
    ]);

    undo.answer({ kind: "saved" });

    await expect.element(page.getByText(t("inbox.unsnoozed", { text: SKETCH }))).toBeVisible();
  });

  test.for([
    { row: "first", snoozed: SKETCH, next: FERN.text },
    { row: "last", snoozed: FERN.text, next: SKETCH },
  ])(
    "snoozing the $row task moves the focus to the Snooze button of the other",
    async ({ snoozed, next }) => {
      const snooze = holdAction(vi.mocked(changeSnoozesAction));
      await renderInSite(homeInbox(TWO_AWAKE));
      await button(t("inbox.snoozeTask", { text: snoozed })).click();

      await expect.element(row(snoozed)).not.toBeInTheDocument();
      await expect.element(button(t("inbox.snoozeTask", { text: next }))).toHaveFocus();

      snooze.answer({ kind: "saved" });
    },
  );

  test("a snooze that can't be saved says so and keeps the task", async () => {
    vi.mocked(changeSnoozesAction).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await renderInSite(homeInbox(AWAKE));
    await button(t("inbox.snoozeTask", { text: SKETCH })).click();

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("inbox.failed"));
    await expect.element(sketch()).toBeVisible();
  });

  test("a snooze that fails after the user leaves says so on the next page", async () => {
    const snooze = holdAction(vi.mocked(changeSnoozesAction));
    const { rerender } = await renderInSite(homeInbox(AWAKE));
    await button(t("inbox.snoozeTask", { text: SKETCH })).click();
    await snooze.called;
    usePathname.mockReturnValue("/timer");
    await rerender(<main />);

    snooze.answer({ kind: "problem", text: t("inbox.failed") });

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("inbox.failed"));
  });

  test("the goal above its habits and its one-off tasks leads to its page", async () => {
    await renderInSite(homeInbox(TWO_AWAKE));

    await expect.element(row(FERN.text).getByText(t("passages.kinds.task"))).toBeVisible();
    await expect
      .element(page.getByRole("table").getByRole(...named("link", STREAK_GOAL.name)))
      .toHaveAttribute("href", goalPath(STREAK_GOAL.id));
  });

  test("every control in a row is large enough to tap", async () => {
    await renderInSite(homeInbox(TWO_AWAKE));

    await expect.element(checkbox(FERN.text)).toBeVisible();
    await expect(smallTargets()).resolves.toStrictEqual([]);
  });

  test("a task's name leads to its page", async () => {
    await renderInSite(homeInbox(TWO_AWAKE));

    await expect
      .element(page.getByRole(...named("link", FERN.text)))
      .toHaveAttribute("href", goalPath(FERN.goal.id, FERN.id));
  });

  test("a task's menu edits it in its own goal", async () => {
    const edit = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(homeInbox(TWO_AWAKE));
    await actionsButton(FERN.text).click();
    await page.getByRole(...named("menuitem", t("taskWords.editTask"))).click();
    const dialog = page.getByRole(...named("dialog", t("taskWords.editTask")));
    await dialog.getByRole(...named("textbox", t("taskWords.task"))).fill("Water the fern");
    await dialog.getByRole(...named("button", t("passages.saveEdit"))).click();

    await expect(edit.called).resolves.toStrictEqual([
      {
        goalId: FERN.goal.id,
        passageId: FERN.passage.id,
        change: expect.objectContaining({
          id: FERN.id,
          text: "Water the fern",
        }),
      },
    ]);

    edit.answer(savedWithHistory(FERN.goal.id, FERN.passage.id, 1));

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(actionsButton(FERN.text)).toHaveFocus();
  });

  test.for([
    {
      action: "split",
      item: t("taskWords.split.title"),
      title: t("taskWords.split.title"),
    },
    {
      action: "move",
      item: t("taskWords.move.menu"),
      title: t("taskWords.move.title"),
    },
  ])("a task's menu opens the dialog to $action it", async ({ item, title }) => {
    await renderInSite(homeInbox(TWO_AWAKE));
    const menu = button(t("passages.actions", { text: FERN.text }));
    await menu.click();
    await page.getByRole(...named("menuitem", item)).click();

    await expect.element(page.getByRole(...named("dialog", title))).toBeVisible();

    await userEvent.keyboard("{Escape}");

    await expect.element(menu).toHaveFocus();
  });

  test("a task's menu can remove it", async () => {
    const remove = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(homeInbox(TWO_AWAKE));
    await button(t("passages.actions", { text: FERN.text })).click();
    await page.getByRole(...named("menuitem", t("taskWords.removeTask"))).click();

    await expect(remove.called).resolves.toStrictEqual([
      {
        goalId: FERN.goal.id,
        passageId: FERN.passage.id,
        change: { kind: "remove", id: FERN.id },
      },
    ]);

    remove.answer(savedWithHistory(FERN.goal.id, FERN.passage.id, 1));
  });

  test("checking off a one-off task takes it from the Inbox and moves the focus to the other checkbox, without a notification", async () => {
    const { id, goal, text } = FERN;
    const passageId = FERN.passage.id;
    const passage = { goalId: goal.id, passageId };
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(homeInbox(TWO_AWAKE));
    const fern = checkbox(text);
    await fern.click();

    await expect.element(fern).not.toBeInTheDocument();
    await expect.element(sketch()).toHaveFocus();
    await expect(check.called).resolves.toStrictEqual([
      { ...passage, change: { kind: "check", id, checkedOff: true } },
    ]);

    check.answer(savedWithHistory(goal.id, passageId, 1));

    await expect.element(fern).toBeVisible();
    await expect.element(closeNotification()).not.toBeInTheDocument();
  });

  test("a check-off that can't be saved says so and keeps the task", async () => {
    vi.mocked(changeTaskAction).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await renderInSite(homeInbox(TWO_AWAKE));
    await checkbox(FERN.text).click();

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("passages.changeFailed"));
    await expect.element(checkbox(FERN.text)).toBeVisible();
  });
});
