import {
  PASSAGE_WORD_MAX,
  SPLIT_PARTS,
  TASK_LINE_MAX,
} from "@/constants/features/passages/passages.ts";
import {
  characterLimit,
  formatCount,
  formatQuantity,
} from "@/copy/shared/count.ts";
import type {
  Passage,
  PassageKind,
} from "@/domain/features/passages/passage.ts";
import type { Task, TaskChange } from "@/domain/features/passages/task.ts";

type CheckOffs = Pick<Task, "recurring" | "checkedOff">;

// How many pasted lines a full Split dialog left out.
function notAdded(count: number, limit: string): string {
  if (count === 1) {
    return `1 pasted line wasn’t added. ${limit}`;
  }
  return `${formatCount(count)} pasted lines weren’t added. ${limit}`;
}

// A Tasks passage's words for what it holds.
const TASK_COPY = {
  task: "Task",
  taskCount: (count: number): string => formatQuantity(count, "task", "tasks"),
  taskAdded: "Task added.",
  taskEdited: "Task edited.",
  taskRemoved: "Task removed.",
  taskSplit: (count: number): string =>
    `Task split into ${TASK_COPY.taskCount(count)}.`,
  addTask: "Add task",
  editTask: "Edit task",
  removeTask: "Remove task",
  split: {
    title: "Split task",
    description:
      "Write each part as its own task. The parts replace this task in the same place.",
    original: "This task",
    parts: "New tasks",
    part: (number: number): string => `Task ${formatCount(number)}`,
    removePart: (number: number): string =>
      `Remove task ${formatCount(number)}`,
    addPart: "Add another task",
    pasteHint: "Paste several lines to make a task from each.",
    notAdded: (count: number): string =>
      notAdded(
        count,
        `You can split a task into at most ${formatCount(SPLIT_PARTS.max)} tasks.`,
      ),
    submit: (count: number): string =>
      `Split into ${TASK_COPY.taskCount(count)}`,
  },
  move: {
    title: "Move task",
    menu: "Move task…",
    description:
      "Choose a passage in this grimoire or another. The task goes to the end of it.",
    original: "This task",
  },
};

// A Tallies passage's words for the same things.
const TALLY_COPY: typeof TASK_COPY = {
  task: "Tally",
  taskCount: (count: number): string =>
    formatQuantity(count, "tally", "tallies"),
  taskAdded: "Tally added.",
  taskEdited: "Tally edited.",
  taskRemoved: "Tally removed.",
  taskSplit: (count: number): string =>
    `Tally split into ${TALLY_COPY.taskCount(count)}.`,
  addTask: "Add tally",
  editTask: "Edit tally",
  removeTask: "Remove tally",
  split: {
    title: "Split tally",
    description:
      "Write each part as its own tally. The parts replace this tally in the same place.",
    original: "This tally",
    parts: "New tallies",
    part: (number: number): string => `Tally ${formatCount(number)}`,
    removePart: (number: number): string =>
      `Remove tally ${formatCount(number)}`,
    addPart: "Add another tally",
    pasteHint: "Paste several lines to make a tally from each.",
    notAdded: (count: number): string =>
      notAdded(
        count,
        `You can split a tally into at most ${formatCount(SPLIT_PARTS.max)} tallies.`,
      ),
    submit: (count: number): string =>
      `Split into ${TALLY_COPY.taskCount(count)}`,
  },
  move: {
    title: "Move tally",
    menu: "Move tally…",
    description:
      "Choose a passage in this grimoire or another. The tally goes to the end of it.",
    original: "This tally",
  },
};

const INVALID_CHANGE =
  "The change couldn’t be read. Reload the page and try again.";

const PASSAGES_COPY = {
  ...TASK_COPY,
  // The words for what a passage holds, by its kind.
  wordsOf: (kind: PassageKind): typeof TASK_COPY => {
    if (kind === "tally") {
      return TALLY_COPY;
    }
    return TASK_COPY;
  },
  settings: "Passage settings",
  closeSettings: "Close passage settings",
  save: "Save passage",
  saved: "Passage saved.",
  moved: "Passage moved.",
  removed: "Passage removed.",
  nameTaken: ({
    grimoireName,
    passageName,
  }: {
    readonly grimoireName: string;
    readonly passageName: string;
  }): string =>
    `${grimoireName} already has a passage named ${passageName.trim()}.`,
  nameHint: characterLimit(PASSAGE_WORD_MAX),
  // Words the message of an issue from PASSAGE_WORD.
  nameProblem: (problem: string | undefined): string => {
    if (problem === "multiLine") {
      return "Keep the passage name on one line.";
    }
    if (problem === "tooLong") {
      return `Use a shorter name, of at most ${formatCount(PASSAGE_WORD_MAX)} characters.`;
    }
    return "A passage needs a name.";
  },
  unavailable: "This passage is no longer available.",
  invalidChange: INVALID_CHANGE,
  invalidText: `Use 1 to ${formatCount(TASK_LINE_MAX)} characters on one line.`,
  changeProblems: {
    inactive: "The grimoire is deleted. Restore it, then try again.",
    invalid: INVALID_CHANGE,
    missing: "This task or tally is no longer available.",
    "equal-parts": "Two of the parts have the same text. Change one of them.",
    unchanged: "Nothing changed.",
  },
  // Why a task can't move to the passage that the user chose.
  alreadyThere: (text: string, isCheckedOff: boolean): string => {
    if (isCheckedOff) {
      return `“${text}” is already checked off in that passage.`;
    }
    return `“${text}” is already in that passage.`;
  },
  // A failed save of a passage's settings, a removal, a pin or a move among
  // the pinned passages, and a change to a task or tally.
  saveFailed: "The passage couldn’t be saved. Try again.",
  removeFailed: "The passage couldn’t be removed. Try again.",
  pinFailed: "The change to the pinned passages couldn’t be saved. Try again.",
  changeFailed: "The change to the task or tally couldn’t be saved. Try again.",
  undo: "Undo",
  // The checkbox of a task, checked off or not.
  toggle: (text: string, isCheckedOff: boolean): string => {
    if (isCheckedOff) {
      return `Uncheck ${text}`;
    }
    return `Check off ${text}`;
  },
  checkedOff: "Task checked off.",
  unchecked: "Task unchecked.",
  savedChange: "Change saved.",
  undoneChange: "Change undone.",
  // What to say once a change is saved. A move says nothing.
  changed: (change: TaskChange, kind: PassageKind): string | undefined => {
    if (change.kind === "move" || change.kind === "place") {
      return undefined;
    }
    if (change.kind === "check") {
      if (change.checkedOff) {
        return PASSAGES_COPY.checkedOff;
      }
      return PASSAGES_COPY.unchecked;
    }
    const words = PASSAGES_COPY.wordsOf(kind);
    if (change.kind === "split") {
      return words.taskSplit(change.texts.length);
    }
    if (change.kind === "add") {
      return words.taskAdded;
    }
    if (change.kind === "edit") {
      return words.taskEdited;
    }
    return words.taskRemoved;
  },
  thisGrimoire: (name: string): string => `${name} (this grimoire)`,
  noMovePassages: "No passages available.",
  sameTaskNumber: (name: string, number: number): string =>
    `It stays task #${formatCount(number)} in ${name}.`,
  // The hints name only what the task has.
  newTaskNumber: (name: string, number: number, task: CheckOffs): string => {
    const becomes = PASSAGES_COPY.becomesTask(name, number);
    if (task.recurring) {
      return `${becomes} Its repeat, checkmarks and streak come with it.`;
    }
    if (task.checkedOff) {
      return `${becomes} Its checkmark comes with it.`;
    }
    return becomes;
  },
  becomesTask: (name: string, number: number): string =>
    `In ${name} it becomes task #${formatCount(number)}.`,
  leavesTasks: (name: string, task: CheckOffs): string => {
    if (task.recurring) {
      return `Its task number, repeat, checkmarks and streak won’t carry over to ${name}.`;
    }
    if (task.checkedOff) {
      return `Its task number and checkmark won’t carry over to ${name}.`;
    }
    return `It will lose its task number when moved to ${name}.`;
  },
  passageLeaves: (
    { name, type }: Pick<Passage, "name" | "type">,
    from: string,
    to: string,
    count: number,
  ): string => {
    if (count === 0) {
      return `${name} will leave ${from} for ${to}.`;
    }
    const held = PASSAGES_COPY.wordsOf(type).taskCount(count);
    return `${name} and its ${held} will leave ${from} for ${to}.`;
  },
  cancel: "Cancel",
  close: "Close",
  done: "Checked off",
  saveEdit: "Save",
  actions: (text: string): string => `Actions for ${text}`,
  taskNumber: (number: number): string => `Task #${formatCount(number)}`,
  fields: {
    name: "Passage name",
    kind: "Kind",
    grimoire: "Grimoire",
    passage: "Passage",
  },
  kinds: {
    essay: "Essay",
    task: "Tasks",
    tally: "Tallies",
    // The Zotero List kind, stored as "zotero-collection".
    "zotero-collection": "Zotero List",
  },
} as const;

export { PASSAGES_COPY };
