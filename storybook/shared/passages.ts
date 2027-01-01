import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { LABEL_ID, type Label } from "@/domain/features/passages/label.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import { PASSAGE_ID, type Passage } from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import type { Tally } from "@/domain/features/tallies/tally.ts";
import { GOAL_ID } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";

/** A Saturday. */
const TODAY: LocalDate = "2026-12-19";

const SECTION_TWO: Label = {
  id: LABEL_ID.parse("00000000-0000-4000-8000-000000000841"),
  name: "Section two",
  position: 0,
};

const TASKS: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000811"),
  name: null,
});

const HABITS: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000814"),
  name: null,
  type: "habit",
});

const TALLIES: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000812"),
  name: null,
  type: "tally",
});

const CHAPTER_TWO: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000817"),
  name: "Chapter Two",
  type: "essay",
});

const SOURCES: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000818"),
  name: "Botanical Sources",
  type: "zotero-collection",
});

const LIFE_HABITS: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000813"),
  name: null,
  type: "habit",
});

const LIFE_TASKS: Passage = samplePassage({
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000815"),
  name: null,
});

const THESIS: MoveGoal = {
  id: GOAL_ID.parse("00000000-0000-4000-8000-000000000801"),
  name: "Thesis",
  active: true,
  sharing: { kind: "private" },
  nextTaskNumber: 5,
  passages: [HABITS, TASKS, TALLIES],
  labels: [SECTION_TWO],
};

const LIFE: MoveGoal = {
  id: GOAL_ID.parse("00000000-0000-4000-8000-000000000802"),
  name: "Life",
  active: true,
  sharing: { kind: "private" },
  nextTaskNumber: 1,
  passages: [
    LIFE_HABITS,
    LIFE_TASKS,
    samplePassage({
      id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000816"),
      name: null,
      type: "tally",
    }),
  ],
  labels: [],
};

const TASK: Task = sampleTask({
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000821"),
  text: "Tighten the opening argument in section two",
  taskNumber: 1,
  label: SECTION_TWO,
  days: [],
});

const DONE_TASK: Task = sampleTask({
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000824"),
  text: "Send the draft to my adviser",
  taskNumber: 4,
  checkedOff: true,
  days: [],
});

const HABIT: Task = sampleTask({
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000822"),
  text: "Write 300 words before noon",
  taskNumber: 2,
  recurring: true,
  days: [1, 3, 5, 6],
  aimTimes: 3,
  cadence: "weekly",
  timesInPeriod: 2,
});

const TALLY_TASK: Task = sampleTask({
  id: TASK_ID.parse("00000000-0000-4000-8000-000000000823"),
  text: "Words drafted",
  taskNumber: 3,
});

const TALLY: Tally = {
  id: TALLY_TASK.id,
  passageId: TALLIES.id,
  text: TALLY_TASK.text,
  sum: "3450",
  days: [
    { date: "2026-12-13", total: "420" },
    { date: "2026-12-14", total: "680" },
    { date: "2026-12-15", total: "0" },
    { date: "2026-12-16", total: "910" },
    { date: "2026-12-17", total: "540" },
    { date: "2026-12-18", total: "300" },
    { date: TODAY, total: "600" },
  ],
};

export {
  CHAPTER_TWO,
  DONE_TASK,
  HABIT,
  HABITS,
  LIFE,
  LIFE_HABITS,
  LIFE_TASKS,
  SOURCES,
  TALLIES,
  TALLY,
  TALLY_TASK,
  TASK,
  TASKS,
  THESIS,
  TODAY,
};
