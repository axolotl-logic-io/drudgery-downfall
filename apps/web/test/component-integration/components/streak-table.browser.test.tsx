import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { StreakTable } from "@/client/features/home/streak-table.tsx";
import type { StreakTaskPassages } from "@/shared/contracts/streaks/streak-task-passages.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { containing, named } from "../../support/stable/named.ts";
import {
  SKETCH,
  STREAK_GRIMOIRE,
  STREAK_PASSAGE_ID,
  STRETCH,
} from "../streaks/streak-grimoire-fixtures.ts";

const NO_PASSAGES: StreakTaskPassages = { choices: [], defaults: {} };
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

function square(
  task: string,
  period: string,
): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("button", HOME_COPY.square(task, period)));
}

describe("use_case_home_streaks", () => {
  test("the table links each quest and shows each task's week and streak", {
    tags: ["discoverability"],
  }, async () => {
    await render(
      <StreakTable
        cadence="daily"
        quests={[STREAK_GRIMOIRE]}
        taskPassages={NO_PASSAGES}
      />,
    );

    const table = page.getByRole(
      ...named("table", CADENCE_COPY.words("daily").heading),
    );

    await expect.element(table).toBeVisible();
    // A cadence without a recurring task has no table.
    await expect
      .element(
        page.getByRole(...named("table", CADENCE_COPY.words("weekly").heading)),
      )
      .not.toBeInTheDocument();
    await expect
      .element(page.getByRole(...named("link", STREAK_GRIMOIRE.quest.name)))
      .toHaveAttribute("href", `/grimoires/${STREAK_GRIMOIRE.quest.id}`);
    await expect
      .element(page.getByRole(...named("rowheader", STRETCH)))
      .toBeVisible();
    await expect
      .element(square(STRETCH, "Tue 24 Nov"))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(square(SKETCH, "Mon 23 Nov"))
      .toHaveAttribute("aria-pressed", "false");
    await expect
      .element(square(SKETCH, "Tue 24 Nov"))
      .toHaveAccessibleName(`${SKETCH}, Tue 24 Nov`);
    await expect
      .element(square(STRETCH, "Tue 24 Nov"))
      .toHaveAccessibleName(`${STRETCH}, Tue 24 Nov`);
    await expect
      .element(square(STRETCH, "Fri 20 Nov"))
      .toHaveAttribute("aria-pressed", "false");
    // Sketch was added on Thursday the 19th, and Wednesday can still be
    // checked off.
    await expect
      .element(square(SKETCH, "Wed 18 Nov"))
      .toHaveAttribute("aria-pressed", "false");

    const stretchRow = page.getByRole(...named("row", containing(STRETCH)));

    await expect
      .element(stretchRow.getByRole(...named("cell", "4 days")))
      .toHaveTextContent("4days");
  });
});
