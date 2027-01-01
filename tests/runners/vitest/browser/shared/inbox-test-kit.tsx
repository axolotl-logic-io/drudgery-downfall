import type { JSX } from "react";
import { type Locator, page } from "vitest/browser";
import {
  FERN,
  SKETCH,
  SKETCH_ID,
  STREAK_GOAL,
  STREAK_HOME,
  STREAK_PASSAGE,
  TASKS_PASSAGE,
  TODAY,
} from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { type HomeSample, sampleHomeTask } from "#tests/shared/home-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import { InboxItems, UnsnoozeButton } from "@/web/features/inbox/inbox-items.tsx";
import { dayName } from "@/web/shared/utils/calendar-days.ts";

/** One habit, which is for today. */
const SKETCH_HOME: HomeSample = {
  ...STREAK_HOME,
  tasks: STREAK_HOME.tasks.filter(({ id }) => id === SKETCH_ID),
};
const WITH_FERN: HomeSample = {
  ...SKETCH_HOME,
  tasks: [
    ...SKETCH_HOME.tasks,
    sampleHomeTask({
      goalId: FERN.goal.id,
      id: FERN.id,
      text: FERN.text,
      taskNumber: FERN.taskNumber,
      passage: FERN.passage,
    }),
  ],
};
function itemsOf(home: HomeSample): readonly InboxItem[] {
  return inboxItems(home);
}

const MOVES: readonly MoveGoal[] = [
  {
    ...STREAK_GOAL,
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 4,
    passages: [STREAK_PASSAGE, TASKS_PASSAGE],
  },
];
const TASK_PASSAGES: StreakTaskPassages = {
  choices: [{ goalId: STREAK_GOAL.id, goalName: STREAK_GOAL.name, id: STREAK_PASSAGE.id }],
  defaultId: STREAK_PASSAGE.id,
};
const AWAKE = itemsOf(SKETCH_HOME);
const TWO_AWAKE = itemsOf(WITH_FERN);
const TWO_SNOOZED = itemsOf({ ...WITH_FERN, snoozes: [{ id: SKETCH_ID }, { id: FERN.id }] });
const ONE_SNOOZED = itemsOf({ ...WITH_FERN, snoozes: [{ id: SKETCH_ID }] });

function homeInbox(
  items: readonly InboxItem[],
  taskPassages: StreakTaskPassages = TASK_PASSAGES,
): JSX.Element {
  return (
    <InboxItems items={items}>
      <section>
        <UnsnoozeButton />
        <HomeInbox moveGoals={MOVES} taskPassages={taskPassages} />
      </section>
    </InboxItems>
  );
}

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function checkbox(text: string): Locator {
  return page.getByRole(...named("checkbox", t("passages.toggle", { text, checkedOff: "false" })));
}

/** A habit's square for a day, with how many times it was done. */
function square(habit: string, date: string, count: number): Locator {
  return button(t("goalHistory.square", { habit, day: dayName(date), count }));
}

/** The habit's square for today. */
function sketch(count = 0): Locator {
  return square(SKETCH, TODAY, count);
}

export {
  AWAKE,
  button,
  checkbox,
  homeInbox,
  itemsOf,
  ONE_SNOOZED,
  SKETCH_HOME,
  sketch,
  square,
  TWO_AWAKE,
  TWO_SNOOZED,
};
