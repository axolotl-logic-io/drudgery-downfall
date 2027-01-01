import {
  CHAPTER_TWO,
  HABITS,
  LIFE,
  LIFE_HABITS,
  LIFE_TASKS,
  TASKS,
  THESIS,
  TODAY,
} from "#storybook/shared/passages.ts";
import {
  EMPTY_HOME,
  sampleHomeGoal,
  sampleHomePart,
  sampleHomeTask,
  sampleRecord,
} from "#tests/shared/home-test-kit.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import { HOME_WIDGET } from "@/domain/features/home/home-pins.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import type { Home } from "@/server/features/home/home-reads.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";

const THIS_WEEK = new Date("2026-12-17T12:00:00Z");
const WEEKS_SHOWN = 26;

const DRAFT_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000831");
const NOTE_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000832");
const BACKUP_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000833");
const LIBRARIAN_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000835");
const FIGURES_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000836");
const WALK_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000837");
const PIANO_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000838");
const PASSPORT_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000839");
const WATER_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000840");
const POEM_ID = TASK_ID.parse("00000000-0000-4000-8000-000000000841");

/** Half a year with the same days each week, from Sunday, and then the latest week. */
function weeks(usual: string, latest: string): string {
  return `${usual.repeat(WEEKS_SHOWN)}${latest}`;
}

// Today is a Saturday, so each week below ends today.
const HOME: Home = {
  goals: [
    sampleHomeGoal({
      id: THESIS.id,
      name: "Thesis",
      today: TODAY,
    }),
    sampleHomeGoal({
      id: LIFE.id,
      name: "Life",
      today: TODAY,
    }),
  ],
  tasks: [
    sampleHomeTask({
      goalId: THESIS.id,
      id: DRAFT_ID,
      text: "Draft 300 words",
      taskNumber: 1,
      passage: HABITS,
      aimTimes: 2,
    }),
    sampleHomeTask({
      goalId: THESIS.id,
      id: NOTE_ID,
      text: "Send a progress note to my adviser",
      taskNumber: 2,
      passage: HABITS,
      days: [5, 6],
      cadence: "weekly",
    }),
    sampleHomeTask({
      goalId: THESIS.id,
      id: BACKUP_ID,
      text: "Back up my sources",
      taskNumber: 3,
      passage: HABITS,
      cadence: "monthly",
    }),
    sampleHomeTask({
      goalId: THESIS.id,
      id: LIBRARIAN_ID,
      text: "Email the librarian about the missing volume",
      taskNumber: 4,
      passage: TASKS,
    }),
    sampleHomeTask({
      goalId: THESIS.id,
      id: FIGURES_ID,
      text: "Print the figures",
      taskNumber: 5,
      passage: TASKS,
      days: [3],
      checkedOff: true,
      checkedOffOn: "2026-12-16",
    }),
    sampleHomeTask({
      goalId: LIFE.id,
      id: WALK_ID,
      text: "Morning walk",
      taskNumber: 1,
      passage: LIFE_HABITS,
      days: [1, 3, 5, 6],
      aimTimes: 4,
      cadence: "weekly",
    }),
    sampleHomeTask({
      goalId: LIFE.id,
      id: PIANO_ID,
      text: "Practice piano",
      taskNumber: 2,
      passage: LIFE_HABITS,
      createdAt: THIS_WEEK,
    }),
    sampleHomeTask({
      goalId: LIFE.id,
      id: PASSPORT_ID,
      text: "Renew my passport",
      taskNumber: 3,
      passage: LIFE_TASKS,
    }),
    sampleHomeTask({
      goalId: LIFE.id,
      id: WATER_ID,
      text: "Drink a glass of water",
      taskNumber: 4,
      passage: LIFE_HABITS,
      aimTimes: 2,
    }),
    sampleHomeTask({
      goalId: LIFE.id,
      id: POEM_ID,
      text: "Read a poem",
      taskNumber: 5,
      passage: LIFE_HABITS,
      days: [],
    }),
  ],
  parts: [
    sampleHomePart({
      goalId: THESIS.id,
      id: CHAPTER_TWO.id,
      name: CHAPTER_TWO.name ?? "",
      type: "essay",
      days: [1, 4, 6],
    }),
  ],
  records: [
    sampleRecord(DRAFT_ID, weeks("xx2x1..", "1xx3.2x")),
    sampleRecord(NOTE_ID, weeks(".....x.", ".....x.")),
    sampleRecord(BACKUP_ID, `x${".".repeat(29)}x${".".repeat(27)}x${".".repeat(9)}`),
    sampleRecord(WALK_ID, weeks(".x.x.xx", ".x.2.x.")),
    sampleRecord(PIANO_ID, "xx."),
    sampleRecord(WATER_ID, weeks("2232.22", "22.3223")),
    sampleRecord(POEM_ID, weeks("...x...", ".x.....")),
    sampleRecord(CHAPTER_TWO.id, weeks(".x..x..", ".x..x.."), "4210"),
  ],
  snoozes: [],
  usualPlaces: [],
  pins: HOME_WIDGET.options.map((id, row) => ({ id, row })),
  taskPassages: {
    choices: [
      { goalId: THESIS.id, goalName: THESIS.name, id: HABITS.id },
      { goalId: LIFE.id, goalName: LIFE.name, id: LIFE_HABITS.id },
    ],
    defaultId: HABITS.id,
  },
  moveGoals: [THESIS, LIFE],
};

/** Home for someone who has no goals yet. */
const NEW_HOME: Home = {
  ...EMPTY_HOME,
  pins: HOME.pins,
  taskPassages: { choices: [], defaultId: undefined },
  moveGoals: [],
};

const ACTIVITY: Pick<Activity, "experience" | "health" | "potions"> = {
  experience: experienceOf({ ...NO_EVENTS, "checking-off": 40 }, 0),
  health: 85,
  potions: { healing: 2, resurrection: 1 },
};

export { ACTIVITY, HOME, NEW_HOME };
