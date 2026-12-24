// Facts for the health replay: a Life grimoire's tasks, check-offs and
// words, and a Glutton fought since health began on 26 November 2026.

import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import type { EventCounts } from "@/domain/features/experience/experience.ts";
import {
  FIGHT_ID,
  type Fight,
  type GrimoireRef,
} from "@/domain/features/fights/fight.ts";
import type {
  Activity,
  ActivityFacts,
  ActivityReplay,
  EssayWords,
  RecordedEvent,
  WatchedTask,
} from "@/domain/features/health/health.ts";
import { replayActivity } from "@/rules/features/health/health.ts";
import { GLUTTON } from "../../../shared/fight-view-test-kit.ts";
import { sampleGrimoireId, samplePassageId } from "./id-test-kit.ts";

const LIFE: GrimoireRef = {
  id: sampleGrimoireId("162f94f7-e88c-4978-bd9d-77d5703b3255"),
  name: "Life",
};
const NOW = new Date("2026-11-28T15:00:00Z");
const NOW_START = new Date("2026-11-28T00:00:00Z");
const SINCE = new Date("2026-11-26T00:00:00Z");
// The passage the tests' tasks and words are in.
const HABITS = samplePassageId();
const EXAMPLE_FIGHT_ID = FIGHT_ID.parse("6a12f405-0462-4ef5-b12a-fdec8273ed22");

function event(
  kind: RecordedEvent["event"],
  recordedAt: string,
  rest: Partial<RecordedEvent> = {},
): RecordedEvent {
  const at = new Date(recordedAt);
  return {
    event: kind,
    id: recordedAt,
    source: "",
    taskKey: "",
    gainedAt: at,
    recordedAt: at,
    timeZone: "UTC",
    open: true,
    cadence: undefined,
    ...rest,
  };
}

function checkOffEvent(
  task: string,
  recordedAt: string,
  gainedAt = recordedAt,
): RecordedEvent {
  return event("checking-off", recordedAt, {
    gainedAt: new Date(gainedAt),
    taskKey: task,
    cadence: "daily",
  });
}

function daily(text: string, rest: Partial<WatchedTask> = {}): WatchedTask {
  return {
    key: text,
    grimoire: LIFE,
    passage: HABITS,
    text,
    cadence: "daily",
    recurringSince: undefined,
    createdAt: new Date("2026-11-01T09:00:00Z"),
    timeZone: "UTC",
    watchedFrom: SINCE,
    done: false,
    active: true,
    checkOffDays: [],
    ...rest,
  };
}

// A weekly task watched since Monday 9 November, checked off on checkOffDays.
function weekly(checkOffDays: WatchedTask["checkOffDays"]): WatchedTask {
  return daily("Water plants", {
    cadence: "weekly",
    watchedFrom: new Date("2026-11-09T00:00:00Z"),
    checkOffDays,
  });
}

function savedWords(words: number, at: string): EssayWords {
  return { essay: HABITS, active: true, at: new Date(at), words };
}

function sampleFight(startedAt: Date): Fight {
  return {
    id: EXAMPLE_FIGHT_ID,
    monster: GLUTTON,
    startedAt,
    fledAt: null,
    closedAt: null,
  };
}

// Facts with tasks come with a fight since health began, unless given fights.
function sampleReplay({
  counts = NO_EVENTS,
  ...rest
}: Partial<ActivityFacts & { readonly counts: EventCounts }>): ActivityReplay {
  let fights: readonly Fight[] = [];
  if ((rest.tasks?.length ?? 0) > 0) {
    fights = [sampleFight(rest.since ?? SINCE)];
  }
  const facts: ActivityFacts = {
    now: NOW,
    since: SINCE,
    timeZone: "UTC",
    events: [],
    receivedHealing: [],
    tasks: [],
    words: [],
    activeEssays: 0,
    fights,
    ...rest,
  };
  return replayActivity(facts, counts);
}

function sampleActivity(
  facts: Parameters<typeof sampleReplay>[0] = {},
): Activity {
  return sampleReplay(facts).activity;
}

export {
  checkOffEvent,
  daily,
  event,
  HABITS,
  LIFE,
  NOW,
  NOW_START,
  SINCE,
  sampleActivity,
  sampleFight,
  sampleReplay,
  savedWords,
  weekly,
};
