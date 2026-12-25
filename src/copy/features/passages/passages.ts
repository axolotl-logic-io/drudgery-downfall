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
import type { TaskChange } from "@/domain/features/passages/task.ts";

// Every kind of passage calls what it holds tasks.
function taskCount(count: number): string {
  return formatQuantity(count, "task", "tasks");
}

// The Split dialog's words.
const SPLIT_COPY = {
  title: "Split task",
  description:
    "Write each part as its own task. The parts replace this task in the same place.",
  original: "This task",
  parts: "New tasks",
  part: (number: number): string => `Task ${formatCount(number)}`,
  removePart: (number: number): string => `Remove task ${formatCount(number)}`,
  addPart: "Add another task",
  pasteHint: "Paste several lines to make a task from each.",
  // How many pasted lines a full form left out.
  notAdded: (count: number): string => {
    const limit = `You can split a task into at most ${formatCount(SPLIT_PARTS.max)} tasks.`;
    if (count === 1) {
      return `1 pasted line wasn’t added. ${limit}`;
    }
    return `${formatCount(count)} pasted lines weren’t added. ${limit}`;
  },
  submit: (count: number): string => `Split into ${taskCount(count)}`,
  cancel: "Cancel",
  close: "Close",
  failed: "The split couldn’t be saved. Try again.",
} as const;

const PASSAGES_COPY = {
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
  invalidChange: "This change is invalid.",
  changeProblems: {
    missing: "This task is no longer available.",
    "invalid-text": `Use 1 to ${formatCount(TASK_LINE_MAX)} characters on one line.`,
    "equal-parts":
      "Two of the new tasks have the same text. Change one of them.",
    unchanged: "Nothing changed.",
  },
  // Why a task can't move to the passage that the user chose.
  alreadyThere: (text: string, isCheckedOff: boolean): string => {
    if (isCheckedOff) {
      return `“${text}” is already checked off in that passage.`;
    }
    return `“${text}” is already in that passage.`;
  },
  saveFailed: "The change couldn’t be saved. Try again.",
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
  taskAdded: "Task added.",
  taskEdited: "Task edited.",
  taskRemoved: "Task removed.",
  savedChange: "Change saved.",
  undoneChange: "Change undone.",
  addTask: "Add task",
  editTask: "Edit task",
  removeTask: "Remove task",
  // What to say once a change is saved. A move says nothing.
  changed: (change: TaskChange): string | undefined => {
    if (change.kind === "move" || change.kind === "place") {
      return undefined;
    }
    if (change.kind === "check") {
      if (change.checkedOff) {
        return PASSAGES_COPY.checkedOff;
      }
      return PASSAGES_COPY.unchecked;
    }
    if (change.kind === "split") {
      return `Task split into ${taskCount(change.texts.length)}.`;
    }
    if (change.kind === "add") {
      return PASSAGES_COPY.taskAdded;
    }
    if (change.kind === "edit") {
      return PASSAGES_COPY.taskEdited;
    }
    return PASSAGES_COPY.taskRemoved;
  },
  split: SPLIT_COPY,
  move: {
    title: "Move task",
    menu: "Move task…",
    description:
      "Choose a passage in this grimoire or another. The task goes to the end of it.",
    original: "This task",
  },
  thisGrimoire: (name: string): string => `${name} (this grimoire)`,
  noMovePassages: "No passages available.",
  sameTaskNumber: (name: string, number: number): string =>
    `It stays task #${formatCount(number)} in ${name}.`,
  newTaskNumber: (name: string, number: number): string =>
    `In ${name} it becomes task #${formatCount(number)}. Its repeat, checkmarks and streak come with it.`,
  becomesTask: (name: string, number: number): string =>
    `In ${name} it becomes task #${formatCount(number)}.`,
  leavesTasks: (name: string, hasCheckmarks: boolean): string => {
    if (hasCheckmarks) {
      return `Its task number, repeat, checkmarks and streak won’t carry over to ${name}.`;
    }
    return `It will lose its task number when moved to ${name}.`;
  },
  passageLeaves: (
    passage: string,
    from: string,
    to: string,
    count: number,
  ): string => {
    if (count === 0) {
      return `${passage} will leave ${from} for ${to}.`;
    }
    return `${passage} and its ${taskCount(count)} will leave ${from} for ${to}.`;
  },
  cancel: "Cancel",
  close: "Close",
  done: "Checked off",
  saveEdit: "Save",
  actions: (text: string): string => `Actions for ${text}`,
  task: "Task",
  taskCount,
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
