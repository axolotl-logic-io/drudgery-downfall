import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  SKETCH,
  STREAK_GRIMOIRE,
  STREAK_PASSAGE_ID,
} from "#tests/runners/vitest/browser/shared/streak-grimoire-samples.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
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
        taskPassages={TASK_PASSAGES}
      />,
    );

    const period = periodName(t, "daily", BEFORE_REPEATING);
    await expect
      .element(
        page.getByRole(
          ...named(
            "button",
            t("home.unaddedSquare", { task: SKETCH, period }),
            {
              pressed: false,
            },
          ),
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

  function undo(): Locator {
    return page.getByRole(...named("button", t("passages.undo")));
  }

  test("checking today's square says so and offers Undo", async () => {
    const { grimoire, history } = STREAK_GRIMOIRE;
    const historyRequest = {
      grimoireId: grimoire.id,
      passageId: STREAK_PASSAGE_ID,
      change: { kind: "undo", version: 3 },
    } as const;
    vi.mocked(markTaskPeriodAction).mockResolvedValueOnce({
      kind: "saved",
      historyRequest,
    });
    vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
    await renderInSite(
      <RecurringTasks
        grimoires={[STREAK_GRIMOIRE]}
        taskPassages={TASK_PASSAGES}
      />,
    );
    await square(history.today).click();

    await expect
      .element(page.getByText(t("passages.checkedOff")))
      .toBeVisible();

    await undo().click();

    await expect
      .element(page.getByText(t("passages.undoneChange")))
      .toBeVisible();
    expect(changeTaskAction).toHaveBeenCalledExactlyOnceWith(historyRequest);
  });

  test("checking an earlier square says so, without Undo", async () => {
    vi.mocked(markTaskPeriodAction).mockResolvedValueOnce({ kind: "saved" });
    await renderInSite(
      <RecurringTasks
        grimoires={[STREAK_GRIMOIRE]}
        taskPassages={TASK_PASSAGES}
      />,
    );
    await square(EARLIER).click();

    await expect
      .element(page.getByText(t("passages.checkedOff")))
      .toBeVisible();
    await expect.element(undo()).not.toBeInTheDocument();
    expect(markTaskPeriodAction).toHaveBeenCalledExactlyOnceWith({
      grimoireId: STREAK_GRIMOIRE.grimoire.id,
      number: 2,
      date: EARLIER,
      done: true,
    });
  });
});
