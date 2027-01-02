import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { THESIS_PASSAGES } from "#storybook/shared/goals.ts";
import { THESIS_HABITS } from "#storybook/shared/habits.ts";
import { DONE_TASK, HABITS, TASKS, THESIS } from "#storybook/shared/passages.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { containing, named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { GoalContents } from "@/web/features/goals/goal-contents.tsx";

const TEXT = "Read one page aloud";

async function openAdd(): Promise<Locator> {
  await renderInSite(
    <GoalContents
      goalId={THESIS.id}
      passages={THESIS_PASSAGES}
      habits={THESIS_HABITS}
      moveGoals={[THESIS]}
    />,
  );
  await page.getByRole(...named("button", t("taskWords.addTask"))).click();
  const dialog = page.getByRole(...named("dialog", t("taskWords.addTaskTitle")));
  await taskField().fill(TEXT);
  return dialog;
}

function taskField(): Locator {
  return page.getByRole("dialog").getByRole(...named("textbox", t("taskWords.task")));
}

describe("the one button that adds a task to a goal", () => {
  test("says what a subgoal is", async () => {
    const dialog = await openAdd();

    await expect.element(dialog).toHaveAccessibleDescription(t("passages.taskDefinition"));
  });

  test("adds a one-off task unless someone chooses otherwise", async () => {
    const add = holdAction(vi.mocked(changeTaskAction));
    const dialog = await openAdd();
    await dialog.getByRole(...named("button", t("goalOverview.adder.add"))).click();

    await expect(add.called).resolves.toMatchObject([
      { passageId: TASKS.id, change: { kind: "add", text: TEXT, schedule: { days: [] } } },
    ]);

    add.answer({ kind: "saved" });
  });

  test("adds a repeatable task with an aim and no days", async () => {
    const add = holdAction(vi.mocked(changeTaskAction));
    const dialog = await openAdd();
    await dialog.getByRole(...named("radio", t("passages.kinds.habit"))).click();
    await dialog.getByRole(...named("button", t("goalOverview.adder.add"))).click();

    await expect(add.called).resolves.toMatchObject([
      {
        passageId: HABITS.id,
        change: {
          kind: "add",
          text: TEXT,
          schedule: { days: [], aim: { times: 1, cadence: "daily" } },
        },
      },
    ]);

    add.answer({ kind: "saved" });
  });

  test("keeps the whole of a text that is too long, and says what the limit is", async () => {
    await openAdd();
    const text = "a".repeat(TASK_LINE_MAX + 1);
    await taskField().fill(text);
    await userEvent.keyboard("{Enter}");

    await expect
      .element(taskField())
      .toHaveAccessibleDescription(containing(t("passages.invalidText", { max: TASK_LINE_MAX })));
    await expect.element(taskField()).toHaveValue(text);
    expect(changeTaskAction).not.toHaveBeenCalled();
  });

  test("refuses a task that the goal already has, says why and keeps the text", async () => {
    await openAdd();
    await taskField().fill(DONE_TASK.text);
    await userEvent.keyboard("{Enter}");

    await expect
      .element(page.getByRole("dialog").getByRole("alert"))
      .toHaveTextContent(
        t("goalOverview.adder.already", { checkedOff: "true", text: DONE_TASK.text }),
      );
    await expect.element(taskField()).toHaveValue(DONE_TASK.text);
    expect(changeTaskAction).not.toHaveBeenCalled();
  });

  test("a task that the server refuses keeps its text, with the reason in the dialog until the next try", async () => {
    const reason = "The goal is retired. Restore it, then try again.";
    vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "problem", text: reason });
    const dialog = await openAdd();
    await userEvent.keyboard("{Enter}");

    await expect.element(dialog.getByRole("alert")).toHaveTextContent(reason);
    await expect.element(taskField()).toHaveValue(TEXT);
    expect(page.getByText(reason).elements()).toHaveLength(1);

    vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
    await userEvent.keyboard("{Enter}");

    await expect.element(dialog).not.toBeInTheDocument();
  });
});
