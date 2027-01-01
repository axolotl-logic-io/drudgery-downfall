import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { GoalCardTasks } from "@/web/features/passages/goal-card-tasks.tsx";

const GOAL_ID = sampleGoalId();
const GOAL_NAME = "Travel";
const TASKS = samplePassage({ id: samplePassageId(), name: null });
const CARD_NAME = t("goalsPage.collectionIn", {
  collection: t("passages.kinds.task"),
  goal: GOAL_NAME,
});

const WATER = sampleTask({
  id: sampleTaskId(),
  text: "Water the plants",
  recurring: true,
  checkedOff: true,
  timesToday: 2,
  timesInPeriod: 2,
});
const PASSPORT = sampleTask({ id: sampleTaskId(), text: "Renew the passport" });
const DENTIST = sampleTask({ id: sampleTaskId(), text: "Book the dentist" });
const STRETCH = sampleTask({
  id: sampleTaskId(),
  text: "Stretch for ten minutes",
  recurring: true,
});
const MAPS = sampleTask({
  id: sampleTaskId(),
  text: "Download the offline maps",
});
const BAGS = sampleTask({ id: sampleTaskId(), text: "Weigh the bags" });
const INK = sampleTask({
  id: sampleTaskId(),
  text: "Order printer ink",
  checkedOff: true,
});
const CONTENTS: readonly Task[] = [WATER, PASSPORT, DENTIST, STRETCH, MAPS, BAGS, INK];

async function renderCard(): Promise<void> {
  await renderInSite(
    <GoalCardTasks label={CARD_NAME} goalId={GOAL_ID} passage={TASKS} contents={CONTENTS} />,
  );
}

function card(): Locator {
  return page.getByRole(...named("region", CARD_NAME));
}

function checkboxOf({ text }: Task): Locator {
  return card().getByRole("listitem").filter({ hasText: text }).getByRole("checkbox");
}

function timeAdderOf({ text }: Task): Locator {
  return card().getByRole(...named("button", t("schedule.addTime", { text })));
}

function timeTakerOf({ text }: Task): Locator {
  return card().getByRole(...named("button", t("schedule.takeTime", { text })));
}

function countOf({ text }: Task, count: number): Locator {
  return card()
    .getByRole("listitem")
    .filter({ hasText: text })
    .getByText(t("schedule.timesToday", { count }));
}

describe("the tasks on a card of the Goals page", () => {
  test("lists every habit and every open task, past the first few, and no checked-off task", async () => {
    await renderCard();

    await expect.element(checkboxOf(BAGS)).toBeVisible();
    await expect.element(timeAdderOf(WATER)).toBeVisible();
    await expect.element(timeAdderOf(STRETCH)).toBeVisible();
    await expect.element(card().getByText(INK.text)).not.toBeInTheDocument();
    expect(card().getByRole("checkbox").elements()).toHaveLength(
      [PASSPORT, DENTIST, MAPS, BAGS].length,
    );
  });

  test("keeps a habit, and the focus on it, when it is done once more", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderCard();
    timeAdderOf(STRETCH).element().focus();

    await userEvent.keyboard(" ");

    await expect(check.called).resolves.toStrictEqual([
      {
        goalId: GOAL_ID,
        passageId: TASKS.id,
        change: { kind: "check", id: STRETCH.id, checkedOff: true },
      },
    ]);
    await expect.element(timeAdderOf(STRETCH)).toHaveFocus();

    check.answer(savedWithHistory(GOAL_ID, TASKS.id, 1));
  });

  test("takes back one time of a habit that was done twice today", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderCard();

    await expect.element(countOf(WATER, 2)).toBeInTheDocument();

    await timeTakerOf(WATER).click();

    await expect(check.called).resolves.toStrictEqual([
      {
        goalId: GOAL_ID,
        passageId: TASKS.id,
        change: { kind: "check", id: WATER.id, checkedOff: false },
      },
    ]);
    await expect.element(countOf(WATER, 1)).toBeInTheDocument();
    await expect.element(timeTakerOf(WATER)).toHaveFocus();

    check.answer(savedWithHistory(GOAL_ID, TASKS.id, 1));
  });

  test("moves focus to the next task's checkbox when a one-off task leaves", async () => {
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderCard();
    checkboxOf(PASSPORT).element().focus();

    await userEvent.keyboard(" ");

    await expect(check.called).resolves.toHaveLength(1);
    await expect.element(card().getByText(PASSPORT.text)).not.toBeInTheDocument();
    await expect.element(checkboxOf(DENTIST)).toHaveFocus();

    check.answer(savedWithHistory(GOAL_ID, TASKS.id, 1));
  });
});
