import type { JSX } from "react";
import { type Locator, page } from "vitest/browser";
import {
  FERN,
  SKETCH,
  STREAK_GRIMOIRE,
  STREAK_PASSAGE,
} from "#tests/runners/vitest/browser/shared/streak-grimoire-samples.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { HomeInbox } from "@/client/features/inbox/home-inbox.tsx";
import {
  InboxTasks,
  UnsnoozeTasks,
} from "@/client/features/inbox/inbox-tasks.tsx";
import type { InboxTask } from "@/domain/features/inbox/inbox-task.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import { inboxTasks } from "@/rules/features/inbox/inbox.ts";

const ADDRESS = { grimoireId: STREAK_GRIMOIRE.grimoire.id, number: 2 } as const;
const HOME: Parameters<typeof inboxTasks>[0] = {
  streaks: [STREAK_GRIMOIRE],
  oneOffs: [],
  snoozes: [],
  usualPlaces: [],
};
const MOVES: readonly MoveGrimoire[] = [
  {
    ...STREAK_GRIMOIRE.grimoire,
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 4,
    passages: [STREAK_PASSAGE],
  },
];
const AWAKE = inboxTasks(HOME);
const TWO_AWAKE = inboxTasks({ ...HOME, oneOffs: [FERN] });
const TWO_SNOOZED = inboxTasks({
  ...HOME,
  oneOffs: [FERN],
  snoozes: [ADDRESS, { grimoireId: FERN.grimoire.id, number: FERN.taskNumber }],
});
const ONE_SNOOZED = inboxTasks({
  ...HOME,
  oneOffs: [FERN],
  snoozes: [ADDRESS],
});

function homeInbox(tasks: readonly InboxTask[]): JSX.Element {
  return (
    <InboxTasks tasks={tasks}>
      <section>
        <UnsnoozeTasks />
        <HomeInbox moveGrimoires={MOVES} />
      </section>
    </InboxTasks>
  );
}

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function checkbox(text: string): Locator {
  return page.getByRole(
    ...named("checkbox", t("passages.toggle", { text, checkedOff: "false" })),
  );
}

function sketch(): Locator {
  return checkbox(SKETCH);
}

export {
  ADDRESS,
  AWAKE,
  button,
  checkbox,
  homeInbox,
  ONE_SNOOZED,
  sketch,
  TWO_AWAKE,
  TWO_SNOOZED,
};
