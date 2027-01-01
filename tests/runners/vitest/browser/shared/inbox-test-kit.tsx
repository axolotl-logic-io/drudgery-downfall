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
} from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { type HomeSample, sampleHomeTask } from "#tests/shared/home-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import { InboxCount, InboxItems } from "@/web/features/inbox/inbox-items.tsx";

const WITH_FERN: HomeSample = {
  ...STREAK_HOME,
  tasks: [
    ...STREAK_HOME.tasks,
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
    labels: [],
  },
];
const AWAKE = itemsOf(STREAK_HOME);
const TWO_AWAKE = itemsOf(WITH_FERN);
const TWO_SNOOZED = itemsOf({ ...WITH_FERN, snoozes: [{ id: SKETCH_ID }, { id: FERN.id }] });
const ONE_SNOOZED = itemsOf({ ...WITH_FERN, snoozes: [{ id: SKETCH_ID }] });

function homeInbox(items: readonly InboxItem[]): JSX.Element {
  return (
    <InboxItems items={items}>
      <section>
        <InboxCount />
        <HomeInbox moveGoals={MOVES} />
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

/** The habit's button that adds a time. */
function sketch(): Locator {
  return button(t("schedule.addTime", { text: SKETCH }));
}

export { AWAKE, button, checkbox, homeInbox, itemsOf, ONE_SNOOZED, sketch, TWO_AWAKE, TWO_SNOOZED };
