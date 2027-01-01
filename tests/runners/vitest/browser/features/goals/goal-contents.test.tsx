import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { THESIS_PASSAGES } from "#storybook/shared/goals.ts";
import { THESIS_HABITS } from "#storybook/shared/habits.ts";
import { HABITS, TASKS, THESIS } from "#storybook/shared/passages.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { GoalContents } from "@/web/features/goals/goal-contents.tsx";

const TEXT = "Read one page aloud";

async function openAdd(): Promise<Locator> {
  await renderInSite(
    <GoalContents
      goalId={THESIS.id}
      passages={[...THESIS_PASSAGES]}
      habits={THESIS_HABITS}
      moveGoals={[THESIS]}
      tallies={undefined}
      newPassageZotero={undefined}
    />,
  );
  await page.getByRole(...named("button", t("taskWords.addTask"))).click();
  const dialog = page.getByRole(...named("dialog", t("taskWords.addTask")));
  await dialog.getByRole(...named("textbox", t("taskWords.task"))).fill(TEXT);
  return dialog;
}

describe("the one button that adds a task to a goal", () => {
  test("adds a one-off task unless someone chooses otherwise", async () => {
    const add = holdAction(vi.mocked(changeTaskAction));
    const dialog = await openAdd();
    await dialog.getByRole(...named("button", t("goalOverview.adder.add"))).click();

    await expect(add.called).resolves.toMatchObject([
      { passageId: TASKS.id, change: { kind: "add", text: TEXT, schedule: { days: [] } } },
    ]);

    add.answer({ kind: "saved" });
  });

  test("adds a repeatable task with an aim", async () => {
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
          schedule: { days: EVERY_DAY, aim: { times: 1, cadence: "daily" } },
        },
      },
    ]);

    add.answer({ kind: "saved" });
  });
});
