import { ON_BREAK, WORKING } from "#storybook/shared/timer.ts";
import { sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { FIGHTER_ID, SKIRMISH_CODE, SKIRMISH_ID } from "@/domain/features/skirmishes/skirmish.ts";
import { USER_NAME_MAX } from "@/shared/constants/accounts.ts";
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

function minutesIn(minutes: number): number {
  return WORKING.startMs + minutes * 60_000;
}

const SKIRMISH_VIEW: SkirmishView = {
  code: CODE,
  monster: MINOTAUR,
  schedule: WORKING,
  host: MARLOW,
  isOpen: true,
  round: 1,
  hitPointsLeft: 18,
  fighters: [REMY, JUNIPER, MARLOW],
  log: [
    { kind: "began", at: minutesIn(0) },
    { kind: "joined", fighter: JUNIPER, at: minutesIn(1) },
    { kind: "joined", fighter: REMY, at: minutesIn(2) },
    { kind: "damage", fighters: [MARLOW, JUNIPER], damage: 12, at: minutesIn(6) },
    {
      kind: "potion",
      potion: "healing",
      by: MARLOW,
      on: JUNIPER,
      restored: 15,
      at: minutesIn(8),
    },
  ],
  outcome: undefined,
  lastHitBy: undefined,
  readAt: minutesIn(10),
};

const ON_BREAK_VIEW: SkirmishView = { ...SKIRMISH_VIEW, schedule: ON_BREAK };

const CORRESPONDENCE_VIEW: SkirmishView = {
  ...SKIRMISH_VIEW,
  schedule: undefined,
  round: undefined,
  log: [
    ...SKIRMISH_VIEW.log,
    {
      kind: "midnight",
      fighter: JUNIPER,
      damage: MINOTAUR.bite,
      died: false,
      at: minutesIn(9),
    },
  ],
};

const LONG_NAMED: SkirmishFighter = {
  ...MARLOW,
  name: "Marlow of the Lakeside Ferns and Waterfalls".padEnd(USER_NAME_MAX, "s"),
};

const LONG_NAME_VIEW: SkirmishView = {
  ...SKIRMISH_VIEW,
  host: LONG_NAMED,
  fighters: [LONG_NAMED, JUNIPER],
  log: [
    { kind: "joined", fighter: LONG_NAMED, at: minutesIn(1) },
    { kind: "damage", fighters: [LONG_NAMED, JUNIPER], damage: 12, at: minutesIn(6) },
  ],
};

const WON_VIEW: SkirmishView = {
  ...SKIRMISH_VIEW,
  isOpen: false,
  hitPointsLeft: 0,
  log: [...SKIRMISH_VIEW.log, { kind: "slain", by: JUNIPER, at: minutesIn(9) }],
  outcome: "slaying",
  lastHitBy: JUNIPER,
};

const HOST: SkirmishViewer = {
  skirmish: SKIRMISH,
  standing: "fighting",
  fighter: MARLOW.id,
  isHost: true,
  damage: 8,
};

const GUEST: SkirmishViewer = { ...HOST, fighter: JUNIPER.id, isHost: false, damage: 4 };

const SKIRMISH_IN_PROGRESS: SkirmishInProgress = {
  id: SKIRMISH,
  code: CODE,
  monster: MINOTAUR,
  mode: "live",
  hitPointsLeft: SKIRMISH_VIEW.hitPointsLeft,
  isHost: true,
  fighterCount: SKIRMISH_VIEW.fighters.length,
};

export {
  CODE,
  CORRESPONDENCE_VIEW,
  GUEST,
  HOST,
  LONG_NAME_VIEW,
  MINOTAUR,
  ON_BREAK_VIEW,
  SKIRMISH,
  SKIRMISH_IN_PROGRESS,
  SKIRMISH_VIEW,
  WON_VIEW,
};
