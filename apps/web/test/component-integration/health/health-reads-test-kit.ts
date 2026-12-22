import { vi } from "vitest";
import type { GrimoireRef } from "@/domain/fights/fight.ts";
import type {
  Activity,
  RecordedEvent,
  WatchedTask,
} from "@/domain/health/health.ts";
import type * as reads from "@/server/db/features/health/health-reads.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import {
  fixtureActivity,
  fixtureFight,
} from "../../support/fights-test-kit.ts";
import {
  grimoireIdFixture,
  passageIdFixture,
} from "../../support/id-fixtures.ts";

const LIFE: GrimoireRef = {
  id: grimoireIdFixture("162f94f7-e88c-4978-bd9d-77d5703b3255"),
  name: "Life",
};
const NOW = new Date("2026-11-28T15:00:00Z");
const SINCE = new Date("2026-11-26T00:00:00Z");

function checkOff(taskKey: string, when: string, period = when): RecordedEvent {
  const recordedAt = new Date(when);
  return {
    event: "checking-off",
    id: when,
    taskKey,
    gainedAt: new Date(period),
    recordedAt,
    timeZone: "UTC",
    quest: LIFE,
    cadence: "daily",
  };
}

function daily(text: string, isDone = false): WatchedTask {
  return {
    key: text,
    quest: LIFE,
    list: passageIdFixture(),
    text,
    cadence: "daily",
    recurringSince: undefined,
    createdAt: new Date("2026-11-01T09:00:00Z"),
    timeZone: "UTC",
    watchedFrom: SINCE,
    done: isDone,
    checkOffs: [],
  };
}

const MABEL_ACTIVITY: Activity = fixtureActivity({
  now: NOW,
  since: SINCE,
  timeZone: "UTC",
  counts: {
    ...NO_EVENTS,
    adding: 60,
    "checking-off": 3,
  },
  fights: [fixtureFight(SINCE)],
  events: [
    checkOff("Brush teeth", "2026-11-27T07:30:00Z"),
    checkOff("Brush teeth", "2026-11-28T07:42:00Z"),
    checkOff("Journal", "2026-11-28T09:05:00Z", "2026-11-27T12:00:00Z"),
  ],
  tasks: [daily("Floss"), daily("Take vitamins"), daily("Stretch")],
});

const readActivityNow = vi.fn<typeof reads.readActivityNow>(() =>
  Promise.resolve(MABEL_ACTIVITY),
);

export { MABEL_ACTIVITY, readActivityNow };
