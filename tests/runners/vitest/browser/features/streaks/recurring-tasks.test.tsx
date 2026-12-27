import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  SKETCH,
  STREAK_GRIMOIRE,
  STREAK_PASSAGE_ID,
} from "#tests/runners/vitest/browser/shared/streak-grimoire-samples.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import { periodName } from "@/client/features/streaks/period-name.ts";
import { RecurringTasks } from "@/client/features/streaks/recurring-tasks.tsx";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";

const TASK_PASSAGES: StreakTaskPassages = {
  choices: [
    {
      grimoireId: STREAK_GRIMOIRE.grimoire.id,
      grimoireName: STREAK_GRIMOIRE.grimoire.name,
      id: STREAK_PASSAGE_ID,
      name: "Tasks",
    },
  ],
  defaultId: STREAK_PASSAGE_ID,
};

const CALL = "Call grandma";
const EARLIER = "2026-11-23";
const BEFORE_REPEATING = "2026-11-18";

function addButton(): Locator {
  return page.getByRole(...named("button", t("home.addTask")));
}

function taskField(): Locator {
  return page.getByRole(...named("textbox", t("taskWords.task")));
}

describe("adding a recurring task from Home", () => {
  test("canceling discards the draft and restores focus to Add", async () => {
    await renderInSite(
      <RecurringTasks
        grimoires={[STREAK_GRIMOIRE]}
        order={[]}
        taskPassages={TASK_PASSAGES}
      />,
    );
    await addButton().click();
    await taskField().fill(CALL);
    const dialog = page.getByRole(...named("dialog", t("home.addTask")));
    await dialog.getByRole(...named("button", t("home.cancel"))).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(addButton()).toHaveFocus();

    await addButton().click();

    await expect.element(taskField()).toHaveValue("");
  });
});

describe("a square from before a task repeated", () => {
  test("its name says that the task wasn't repeating yet", async () => {
    await renderInSite(
      <RecurringTasks
        grimoires={[STREAK_GRIMOIRE]}
        order={[]}
        taskPassages={TASK_PASSAGES}
      />,
    );

    const period = periodName(t, "daily", BEFORE_REPEATING);
    await expect
      .element(
        page.getByRole(
          ...named("button", `${SKETCH}, ${period}, not repeating yet`, {
            pressed: false,
          }),
        ),
      )
      .toBeVisible();
  });
});

describe("checking off a square of a streak", () => {
  function square(date: string): Locator {
    return page.getByRole(
      ...named(
        "button",
        t("home.square", {
          task: SKETCH,
          period: periodName(t, "daily", date),
        }),
      ),
    );
  }

  test.for([
    { name: "today's", date: STREAK_GRIMOIRE.history.today },
    { name: "an earlier", date: EARLIER },
  ])(
    "checking $name square saves it without a notification",
    async ({ date }) => {
      const mark = holdAction(vi.mocked(markTaskPeriodAction));
      await renderInSite(
        <RecurringTasks
          grimoires={[STREAK_GRIMOIRE]}
          order={[]}
          taskPassages={TASK_PASSAGES}
        />,
      );
      await square(date).click();

      await expect(mark.called).resolves.toStrictEqual([
        {
          grimoireId: STREAK_GRIMOIRE.grimoire.id,
          number: 2,
          date,
          done: true,
        },
      ]);
      await expect
        .element(square(date))
        .toHaveAttribute("aria-pressed", "true");

      mark.answer(
        savedWithHistory(STREAK_GRIMOIRE.grimoire.id, STREAK_PASSAGE_ID, 3),
      );

      // The held change ends when the square clears, as the test's history never changes.
      await expect
        .element(square(date))
        .toHaveAttribute("aria-pressed", "false");
      await expect
        .element(
          page.getByRole(...named("button", t("site.closeNotification"))),
        )
        .not.toBeInTheDocument();
    },
  );
});
