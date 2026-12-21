import type { TaskChange } from "@/shared/domain/passages/task.ts";
import type { SplitCopy } from "@/shared/presentation/ui/editable-list-contract.ts";
import { formatCount } from "./count.ts";

// Every passage kind calls its items tasks.
function itemCount(count: number): string {
  if (count === 1) {
    return "1 task";
  }
  return `${formatCount(count)} tasks`;
}

const SPLIT_COPY: SplitCopy = {
  title: "Split task",
  description:
    "Write each part as its own task. The parts replace this task in the same place.",
  original: "This task",
  parts: "New tasks",
  part: (number: number): string => `Task ${formatCount(number)}`,
  removePart: (number: number): string => `Remove task ${formatCount(number)}`,
  addPart: "Add another task",
  pasteHint: "Paste several lines to make a task from each.",
  submit: (count: number): string => `Split into ${itemCount(count)}`,
  cancel: "Cancel",
  close: "Close",
  failed: "The split couldn’t be saved. Try again.",
};

const PASSAGES_COPY = {
  settings: "Passage settings",
  closeSettings: "Close passage settings",
  save: "Save passage",
  saved: "Passage saved.",
  nameTaken: ({
    grimoireName,
    passageName,
  }: {
    readonly grimoireName: string;
    readonly passageName: string;
  }): string =>
    `${grimoireName} already has a passage named ${passageName.trim()}.`,
  unavailable: "This passage is unavailable.",
  invalidChange: "This change is invalid.",
  changeProblems: {
    missing: "This passage or task is unavailable.",
    "invalid-text":
      "Use 1 to 200 characters on one line. A Notes passage allows up to 1000 characters across lines.",
    unchanged: "Nothing changed.",
  },
  saveFailed: "The change could not be saved. Try again.",
  undo: "Undo",
  redo: "Redo",
  checkOff: "Check off",
  uncheck: "Uncheck",
  checkedOff: "Task checked off.",
  unchecked: "Task unchecked.",
  savedChange: "Change saved.",
  undoneChange: "Change undone.",
  redoneChange: "Change reapplied.",
  addTask: "Add task",
  editTask: "Edit task",
  removeTask: "Remove task",
  changed: (change: TaskChange): string | undefined => {
    if (change.kind === "move" || change.kind === "place") {
      return;
    }
    if (change.kind === "check") {
      if (change.checkedOff) {
        return PASSAGES_COPY.checkedOff;
      }
      return PASSAGES_COPY.unchecked;
    }
    if (change.kind === "split") {
      return `Task split into ${itemCount(change.texts.length)}.`;
    }
    return PASSAGES_COPY.savedChange;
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
  chooseMoveDay: (list: string): string => `Choose a day for ${list}`,
  passageLeaves: (
    passage: string,
    from: string,
    to: string,
    count: number,
  ): string => {
    if (count === 0) {
      return `${passage} will leave ${from} for ${to}.`;
    }
    return `${passage} and its ${itemCount(count)} will leave ${from} for ${to}.`;
  },
  cancel: "Cancel",
  close: "Close",
  done: "Done",
  saveEdit: "Save",
  actions: "Actions for this task",
  task: "Task",
  itemCount,
  typeTooLong:
    "Some tasks are too long for that kind. Shorten them to one line of 200 characters or fewer first.",
  taskNumber: (number: number): string => `Task #${formatCount(number)}`,
  fields: {
    name: "Passage name",
    kind: "Kind",
    quest: "Grimoire",
    list: "Passage",
  },
  kinds: {
    essay: "Essay",
    plain: "Plain",
    task: "Tasks",
    "quick-note": "Notes",
    tally: "Tallies",
    date: "Dates",
    "zotero-collection": "Zotero Collection",
  },
} as const;

export { PASSAGES_COPY };
