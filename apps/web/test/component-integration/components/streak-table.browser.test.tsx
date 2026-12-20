import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { StreakTable } from "@/client/features/home/streak-table.tsx";
import type { StreakTaskPassages } from "@/shared/contracts/streaks/streak-task-passages.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { named } from "../../support/stable/named.ts";
import {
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
