import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import { periodName } from "@/components/features/home/calendar-days.ts";
import { StreakTable } from "@/components/features/home/streak-table.tsx";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import { named } from "../../support/stable/named.ts";
import {
  SKETCH,
  STREAK_GRIMOIRE,
  STREAK_PASSAGE_ID,
} from "../streaks/streak-grimoire-fixtures.ts";

const TASK_PASSAGES: StreakTaskPassages = {
  choices: [
    {
      questId: STREAK_GRIMOIRE.quest.id,
      grimoireName: STREAK_GRIMOIRE.quest.name,
      id: STREAK_PASSAGE_ID,
      name: "Tasks",
    },
  ],
  defaults: { daily: STREAK_PASSAGE_ID },
};

const CALL = "Call grandma";

function addDaily(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("button", HOME_COPY.addTask("daily")));
}

function taskField(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("textbox", HOME_COPY.taskField));
}

describe("use_case_home_add_recurring_task", () => {
  test("canceling discards the draft and restores focus to Add", {
    tags: ["keyboard-focus"],
  }, async () => {
    await render(
      <StreakTable
        cadence="daily"
        quests={[STREAK_GRIMOIRE]}
        taskPassages={TASK_PASSAGES}
      />,
    );
    await addDaily().click();
    await taskField().fill(CALL);
    const dialog = page.getByRole(
      ...named("dialog", HOME_COPY.addTask("daily")),
    );
    await dialog.getByRole(...named("button", HOME_COPY.cancel)).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(addDaily()).toHaveFocus();

    await addDaily().click();

    await expect.element(taskField()).toHaveValue("");
  });
});

describe("use_case_home_check_off_streak", () => {
  function square(date: string): ReturnType<typeof page.getByRole> {
    return page.getByRole(
      ...named("button", HOME_COPY.square(SKETCH, periodName("daily", date))),
    );
  }

  function undo(): ReturnType<typeof page.getByRole> {
    return page.getByRole(...named("button", PASSAGES_COPY.undo));
  }

  test("checking today's square says so and offers Undo", {
    tags: ["feedback-recovery"],
  }, async () => {
    const { quest, history } = STREAK_GRIMOIRE;
    const historyRequest = {
      questId: quest.id,
      listId: STREAK_PASSAGE_ID,
      change: { kind: "undo", version: 3 },
    } as const;
    vi.mocked(markTaskPeriodAction).mockResolvedValueOnce({
      kind: "saved",
      historyRequest,
    });
    vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
    await render(
      <StreakTable
        cadence="daily"
        quests={[STREAK_GRIMOIRE]}
        taskPassages={TASK_PASSAGES}
      />,
    );
    await square(history.today).click();

    await expect
      .element(page.getByText(PASSAGES_COPY.checkedOff))
      .toBeVisible();

    await undo().click();

    await expect
      .element(page.getByText(PASSAGES_COPY.undoneChange))
      .toBeVisible();
    expect(changeTaskAction).toHaveBeenCalledExactlyOnceWith(historyRequest);
  });

  test("checking an earlier square says so, without Undo", {
    tags: ["feedback-recovery"],
  }, async () => {
    vi.mocked(markTaskPeriodAction).mockResolvedValueOnce({ kind: "saved" });
    await render(
      <StreakTable
        cadence="daily"
        quests={[STREAK_GRIMOIRE]}
        taskPassages={TASK_PASSAGES}
      />,
    );
    await square("2026-11-23").click();

    await expect
      .element(page.getByText(PASSAGES_COPY.checkedOff))
      .toBeVisible();
    await expect.element(undo()).not.toBeInTheDocument();
  });
});
