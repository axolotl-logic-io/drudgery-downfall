import { NOW, ON_BREAK, WORKING } from "#storybook/shared/timer.ts";
import { sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import type { SkirmishGains } from "@/domain/features/health/health.ts";
import { FIGHTER_ID, SKIRMISH_CODE, SKIRMISH_ID } from "@/domain/features/skirmishes/skirmish.ts";
import { SKIRMISH_WIDGET } from "@/domain/features/skirmishes/skirmish-pins.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";
import type {
  SkirmishFighter,
  SkirmishInProgress,
  SkirmishView,
  SkirmishViewer,
} from "@/shared/features/skirmishes/skirmish-view.ts";

const MINOTAUR = sampleMonster("minotaur");

const SKIRMISH = SKIRMISH_ID.parse("22222222-2222-4222-8222-222222222221");
const CODE = SKIRMISH_CODE.parse("7KQ4MX");

const MARLOW: SkirmishFighter = {
  id: FIGHTER_ID.parse("33333333-3333-4333-8333-333333333331"),
  name: "Marlow",
  health: 85,
  isHost: true,
};
const JUNIPER: SkirmishFighter = {
  id: FIGHTER_ID.parse("33333333-3333-4333-8333-333333333332"),
  name: "Juniper",
  health: 15,
  isHost: false,
};
const REMY: SkirmishFighter = {
  id: FIGHTER_ID.parse("33333333-3333-4333-8333-333333333333"),
  name: "Remy",
  health: 0,
  isHost: false,
};

/** The same moment of a timer, two rounds into the fight. */
function inRoundThree(timer: TimerSchedule): TimerSchedule {
  const { workMinutes, breakMinutes, startMs } = timer;
  return { ...timer, startMs: startMs - 2 * (workMinutes + breakMinutes) * MS_PER_MINUTE };
}

function liveLog({ startMs }: TimerSchedule): SkirmishView["log"] {
  function minutesIn(minutes: number): number {
    return startMs + minutes * MS_PER_MINUTE;
  }
  return [
    { kind: "began", at: minutesIn(0) },
    { kind: "joined", fighter: JUNIPER, at: minutesIn(4) },
    { kind: "joined", fighter: REMY, at: minutesIn(6) },
    { kind: "damage", fighters: [MARLOW, JUNIPER, REMY], damage: 7, at: minutesIn(18) },
    { kind: "attack", round: 1, died: [], at: minutesIn(30) },
    { kind: "damage", fighters: [JUNIPER], damage: 2, at: minutesIn(41) },
    {
      kind: "potion",
      potion: "healing",
      by: MARLOW,
      on: JUNIPER,
      restored: 15,
      at: minutesIn(52),
    },
    { kind: "attack", round: 2, died: [REMY], at: minutesIn(60) },
    { kind: "damage", fighters: [MARLOW], damage: 3, at: minutesIn(66) },
  ];
}

const IN_ROUND_THREE = inRoundThree(WORKING);
const ON_THIRD_BREAK = inRoundThree(ON_BREAK);

const SKIRMISH_VIEW: SkirmishView = {
  code: CODE,
  monster: MINOTAUR,
  schedule: IN_ROUND_THREE,
  host: MARLOW,
  isOpen: true,
  round: 3,
  hitPointsLeft: 18,
  fighters: [REMY, JUNIPER, MARLOW],
  log: liveLog(IN_ROUND_THREE),
  outcome: undefined,
  readAt: NOW,
};

const ON_BREAK_VIEW: SkirmishView = {
  ...SKIRMISH_VIEW,
  schedule: ON_THIRD_BREAK,
  log: [
    ...liveLog(ON_THIRD_BREAK),
    { kind: "break", doomed: [], at: Date.parse("2026-12-19T14:08:00Z") },
  ],
};

const SECOND_DAY = Date.parse("2026-12-18T00:00:00Z");
const THIRD_DAY = Date.parse("2026-12-19T00:00:00Z");

const CORRESPONDENCE_VIEW: SkirmishView = {
  ...SKIRMISH_VIEW,
  schedule: undefined,
  round: undefined,
  log: [
    { kind: "began", at: Date.parse("2026-12-17T18:12:00Z") },
    { kind: "joined", fighter: JUNIPER, at: Date.parse("2026-12-17T19:40:00Z") },
    { kind: "joined", fighter: REMY, at: Date.parse("2026-12-17T20:05:00Z") },
    {
      kind: "damage",
      fighters: [JUNIPER],
      damage: 4,
      at: Date.parse("2026-12-17T21:26:00Z"),
    },
    { kind: "midnight", fighter: JUNIPER, damage: MINOTAUR.bite, died: false, at: SECOND_DAY },
    { kind: "midnight", fighter: REMY, damage: MINOTAUR.bite, died: false, at: SECOND_DAY },
    {
      kind: "damage",
      fighters: [MARLOW],
      damage: 5,
      at: Date.parse("2026-12-18T10:33:00Z"),
    },
    {
      kind: "potion",
      potion: "healing",
      by: MARLOW,
      on: JUNIPER,
      restored: 15,
      at: Date.parse("2026-12-18T17:02:00Z"),
    },
    { kind: "midnight", fighter: JUNIPER, damage: MINOTAUR.bite, died: false, at: THIRD_DAY },
    { kind: "midnight", fighter: REMY, damage: MINOTAUR.bite, died: true, at: THIRD_DAY },
    {
      kind: "damage",
      fighters: [MARLOW],
      damage: 3,
      at: Date.parse("2026-12-19T09:47:00Z"),
    },
  ],
};

const WON_VIEW: SkirmishView = {
  ...SKIRMISH_VIEW,
  isOpen: false,
  hitPointsLeft: 0,
  log: [...SKIRMISH_VIEW.log, { kind: "slain", by: JUNIPER, at: NOW }],
  outcome: "slaying",
};

/** A correspondence fight, because only those can be lost. The host fell as its last fighter. */
const LOST_VIEW: SkirmishView = {
  ...CORRESPONDENCE_VIEW,
  fighters: [{ ...MARLOW, health: 0 }],
  log: [
    { kind: "began", at: Date.parse("2026-12-17T18:12:00Z") },
    { kind: "joined", fighter: JUNIPER, at: Date.parse("2026-12-17T19:40:00Z") },
    { kind: "damage", fighters: [JUNIPER], damage: 4, at: Date.parse("2026-12-17T21:26:00Z") },
    { kind: "midnight", fighter: JUNIPER, damage: MINOTAUR.bite, died: false, at: SECOND_DAY },
    { kind: "midnight", fighter: MARLOW, damage: MINOTAUR.bite, died: false, at: SECOND_DAY },
    { kind: "damage", fighters: [MARLOW], damage: 8, at: Date.parse("2026-12-18T10:33:00Z") },
    { kind: "left", fighter: JUNIPER, at: Date.parse("2026-12-18T17:02:00Z") },
    { kind: "midnight", fighter: MARLOW, damage: MINOTAUR.bite, died: true, at: THIRD_DAY },
    { kind: "defeated", at: THIRD_DAY },
  ],
  outcome: "defeated",
};

const ROUND_MS = (WORKING.workMinutes + WORKING.breakMinutes) * MS_PER_MINUTE;
const IDLE_START = IN_ROUND_THREE.startMs - 2 * ROUND_MS;
const IDLE_SCHEDULE: TimerSchedule = { ...IN_ROUND_THREE, startMs: IDLE_START };

/** Nobody hurt the monster in the third round or the fourth. */
const ABANDONED_VIEW: SkirmishView = {
  ...SKIRMISH_VIEW,
  schedule: IDLE_SCHEDULE,
  round: 4,
  hitPointsLeft: 21,
  log: [
    ...liveLog(IDLE_SCHEDULE).slice(0, -1),
    { kind: "attack", round: 3, died: [], at: IDLE_START + 3 * ROUND_MS },
    { kind: "attack", round: 4, died: [], at: IDLE_START + 4 * ROUND_MS },
    { kind: "idle", at: IDLE_START + 4 * ROUND_MS },
  ],
  outcome: "idle",
};

const FLED_VIEW: SkirmishView = {
  ...SKIRMISH_VIEW,
  log: [...SKIRMISH_VIEW.log, { kind: "host-fled", at: NOW }],
  outcome: "fled",
};

/** What the guest's check-offs earned, when the monster gave no prize. */
const WORK_GAINS: SkirmishGains = {
  skirmishId: SKIRMISH,
  prize: undefined,
  total: { experience: 18, gold: 11 },
};

const HOST: SkirmishViewer = {
  skirmish: SKIRMISH,
  standing: "fighting",
  fighter: MARLOW.id,
  isHost: true,
  damage: 8,
  gains: WORK_GAINS,
};

const GUEST: SkirmishViewer = { ...HOST, fighter: JUNIPER.id, isHost: false, damage: 4 };

const WINNER: SkirmishViewer = {
  ...GUEST,
  gains: {
    ...WORK_GAINS,
    prize: MINOTAUR.prize,
    total: {
      experience: WORK_GAINS.total.experience + MINOTAUR.prize.experience,
      gold: WORK_GAINS.total.gold + MINOTAUR.prize.gold,
    },
  },
};

const SKIRMISH_IN_PROGRESS: SkirmishInProgress = {
  id: SKIRMISH,
  code: CODE,
  monster: MINOTAUR,
  mode: "live",
  hitPointsLeft: SKIRMISH_VIEW.hitPointsLeft,
  isHost: true,
  fighterCount: SKIRMISH_VIEW.fighters.length,
};

/** Every widget of the Fight page, pinned in its own row. */
const SKIRMISH_PINS = SKIRMISH_WIDGET.options.map((id, row) => ({ id, row }));

export {
  ABANDONED_VIEW,
  CODE,
  CORRESPONDENCE_VIEW,
  FLED_VIEW,
  GUEST,
  HOST,
  JUNIPER,
  LOST_VIEW,
  MARLOW,
  MINOTAUR,
  ON_BREAK_VIEW,
  REMY,
  SKIRMISH_IN_PROGRESS,
  SKIRMISH_PINS,
  SKIRMISH_VIEW,
  WINNER,
  WON_VIEW,
};
