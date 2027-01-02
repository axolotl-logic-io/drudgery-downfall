import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import type {
  Activity,
  ActivityFacts,
  ActivityReplay,
  EssayWords,
  RecordedEvent,
  WatchedTask,
} from "@/domain/features/health/health.ts";
import {
  FIGHTER_ID,
  type JoinedSkirmish,
  SKIRMISH_CODE,
  SKIRMISH_ID,
} from "@/domain/features/skirmishes/skirmish.ts";
import { replayActivity } from "@/rules/features/health/health.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { samplePassageId } from "./id-test-kit.ts";

const NOW = new Date("2026-11-28T15:00:00Z");
const NOW_START = new Date("2026-11-28T00:00:00Z");
const SINCE = new Date("2026-11-26T00:00:00Z");
const ESSAY = samplePassageId();
const FIGHT = SKIRMISH_ID.parse("6a12f405-0462-4ef5-b12a-fdec8273ed22");
const FIGHTER = FIGHTER_ID.parse("0c0e1b2f-6f0f-4f6c-8a55-9d1a4f0f7a11");
const CODE = SKIRMISH_CODE.parse("BCDFGH");

function event(
  kind: RecordedEvent["event"],
  recordedAt: string,
  rest: Partial<RecordedEvent> = {},
): RecordedEvent {
  const at = new Date(recordedAt);
  return {
    event: kind,
    id: recordedAt,
    essay: undefined,
    taskKey: "",
    gainedAt: at,
    recordedAt: at,
    timeZone: "UTC",
    open: true,
    cadence: undefined,
    gold: 0,
    ...rest,
  };
}

function checkOffEvent(task: string, recordedAt: string, gainedAt = recordedAt): RecordedEvent {
  return event("checking-off", recordedAt, {
    gainedAt: new Date(gainedAt),
    taskKey: task,
    cadence: "daily",
  });
}

function daily(key: string, rest: Partial<WatchedTask> = {}): WatchedTask {
  return {
    key,
    cadence: "daily",
    days: EVERY_DAY,
    aimTimes: 1,
    recurringSince: undefined,
    scheduledSince: undefined,
    createdAt: new Date("2026-11-01T09:00:00Z"),
    timeZone: "UTC",
    watchedFrom: SINCE,
    done: false,
    active: true,
    checkOffDays: [],
    ...rest,
  };
}

function weekly(checkOffDays: WatchedTask["checkOffDays"]): WatchedTask {
  return daily("Water plants", {
    cadence: "weekly",
    watchedFrom: new Date("2026-11-09T00:00:00Z"),
    checkOffDays,
  });
}

function savedWords(words: number, at: string): EssayWords {
  return { essay: ESSAY, active: true, at: new Date(at), words };
}

function ownHit(at: string, damage: number): JoinedSkirmish["hits"][number] {
  return { at: new Date(at), damage, isOwn: true };
}

/** A correspondence fight that the user has on their own. */
function sampleFight(startedAt: Date, rest: Partial<JoinedSkirmish> = {}): JoinedSkirmish {
  return {
    id: FIGHT,
    code: CODE,
    monster: GLUTTON,
    timer: undefined,
    startedAt,
    hits: [],
    result: undefined,
    stays: [{ id: FIGHTER, joinedAt: startedAt, leftAt: null, result: null }],
    companions: [],
    isRemoved: false,
    ...rest,
  };
}

function sampleReplay({
  lures = [],
  ...rest
}: Partial<ActivityFacts> & { readonly lures?: readonly MonsterId[] }): ActivityReplay {
  const facts: ActivityFacts = {
    now: NOW,
    since: SINCE,
    timeZone: "UTC",
    events: [],
    healing: [],
    tasks: [],
    words: [],
    activeEssays: 0,
    skirmishes: [],
    ...rest,
  };
  return replayActivity(facts, {
    checkOffs: 0,
    goldFound: 0,
    goldSpent: 0,
    potions: { healing: 0, resurrection: 0 },
    lures,
  });
}

function sampleActivity(facts: Parameters<typeof sampleReplay>[0] = {}): Activity {
  return sampleReplay(facts).activity;
}

export {
  checkOffEvent,
  daily,
  event,
  NOW,
  NOW_START,
  ownHit,
  SINCE,
  sampleActivity,
  sampleFight,
  sampleReplay,
  savedWords,
  weekly,
};
