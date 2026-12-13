import type { SplitCopy } from "@/components/ui/editable-list-contract.ts";
import type { ListType } from "@/lists/list.ts";
import type { ListItemChange } from "@/lists/list-item.ts";
import { formatCount } from "./count.ts";

function itemName(type: ListType | undefined): "spell" | "prophecy" | "scrit" {
  if (type === "task") {
    return "spell";
  }
  if (type === "date") {
    return "prophecy";
  }
  return "scrit";
}

function itemLabel(type: ListType | undefined): "Spell" | "Prophecy" | "Scrit" {
  if (type === "task") {
    return "Spell";
  }
  if (type === "date") {
    return "Prophecy";
  }
  return "Scrit";
}

function itemWithArticle(type: ListType): "a spell" | "a prophecy" | "a scrit" {
  if (type === "task") {
    return "a spell";
  }
  if (type === "date") {
    return "a prophecy";
  }
  return "a scrit";
}

function itemPlural(type: ListType): string {
  if (type === "date") {
    return "prophecies";
  }
  return `${itemName(type)}s`;
}

function itemCount(type: ListType, count: number): string {
  if (count === 1) {
    return `1 ${itemName(type)}`;
  }
  return `${formatCount(count)} ${itemPlural(type)}`;
}

const LISTS_COPY = {
  settings: "Passage settings",
  closeSettings: "Close passage settings",
  save: "Save passage",
  saved: "Passage saved.",
  nameTaken: ({
    questName,
    listName,
  }: {
    readonly questName: string;
    readonly listName: string;
  }): string => `${questName} already has a passage named ${listName.trim()}.`,
  unavailable: "This passage is unavailable.",
  invalidChange: "This change is invalid.",
  changeProblems: {
    missing: "This passage or scrit is unavailable.",
    "invalid-text":
      "Use 1 to 200 characters on one line. A Notes passage allows up to 1000 characters across lines.",
    unchanged: "Nothing changed.",
  },
  saveFailed: "The change could not be saved. Try again.",
  undo: "Undo",
  redo: "Redo",
  checkOff: "Check off",
  uncheck: "Uncheck",
  checkedOff: "Spell checked off.",
  unchecked: "Spell unchecked.",
  savedChange: "Change saved.",
  undoneChange: "Change undone.",
  redoneChange: "Change reapplied.",
  addListItem: (type: ListType): string => `Add ${itemName(type)}`,
  editListItem: (type: ListType): string => `Edit ${itemName(type)}`,
  removeListItem: (type: ListType): string => `Remove ${itemName(type)}`,
  changed: (change: ListItemChange, type: ListType): string | undefined => {
    if (change.kind === "move" || change.kind === "place") {
      return;
    }
    if (change.kind === "check") {
      if (change.checkedOff) {
        return LISTS_COPY.checkedOff;
      }
      return LISTS_COPY.unchecked;
    }
    if (change.kind === "split") {
      return `${itemLabel(type)} split into ${itemCount(type, change.texts.length)}.`;
    }
    return LISTS_COPY.savedChange;
  },
  split: (type: ListType): SplitCopy => {
    const noun = itemName(type);
    return {
      title: `Split ${noun}`,
      description: `Write each part as its own ${noun}. The parts replace this ${noun} in the same place.`,
      original: `This ${noun}`,
      parts: `New ${itemPlural(type)}`,
      part: (number: number): string =>
        `${itemLabel(type)} ${formatCount(number)}`,
      removePart: (number: number): string =>
        `Remove ${noun} ${formatCount(number)}`,
      addPart: `Add another ${noun}`,
      pasteHint: `Paste several lines to make ${itemWithArticle(type)} from each.`,
      submit: (count: number): string => `Split into ${itemCount(type, count)}`,
      cancel: "Cancel",
      close: "Close",
      failed: "The split couldn’t be saved. Try again.",
    };
  },
  move: (type: ListType) => {
    const noun = itemName(type);
    return {
      title: `Move ${noun}`,
      menu: `Move ${noun}…`,
      description: `Choose a passage in this grimoire or another. The ${noun} goes to the end of it.`,
      original: `This ${noun}`,
    };
  },
  thisQuest: (name: string): string => `${name} (this grimoire)`,
  noMoveLists: "No passages available.",
  sameTaskNumber: (name: string, number: number): string =>
    `It stays spell #${formatCount(number)} in ${name}.`,
  newTaskNumber: (name: string, number: number): string =>
    `In ${name} it becomes spell #${formatCount(number)}. Its repeat, checkmarks and streak come with it.`,
  becomesTask: (name: string, number: number): string =>
    `In ${name} it becomes spell #${formatCount(number)}.`,
  leavesTasks: (name: string, hasCheckmarks: boolean): string => {
    if (hasCheckmarks) {
      return `Its spell number, repeat, checkmarks and streak won’t carry over to ${name}.`;
    }
    return `It will lose its spell number when moved to ${name}.`;
  },
  chooseMoveDay: (list: string): string => `Choose a day for ${list}`,
  listLeaves: (
    { name: list, type }: { readonly name: string; readonly type: ListType },
    from: string,
    to: string,
    count: number,
  ): string => {
    if (count === 0) {
      return `${list} will leave ${from} for ${to}.`;
    }
    return `${list} and its ${itemCount(type, count)} will leave ${from} for ${to}.`;
  },
  cancel: "Cancel",
  close: "Close",
  done: "Done",
  saveEdit: "Save",
  actions: (type: ListType): string => `Actions for this ${itemName(type)}`,
  itemName,
  itemLabel,
  itemWithArticle,
  itemCount,
  typeTooLong:
    "Some scrits are too long for that type. Shorten them to one line of 200 characters or fewer first.",
  taskNumber: (number: number): string => `Spell #${formatCount(number)}`,
  fields: {
    name: "Passage name",
    type: "Type",
    quest: "Grimoire",
    list: "Passage",
  },
  types: {
    essay: "Essay",
    plain: "Plain",
    task: "Spells",
    "quick-note": "Notes",
    tally: "Tallies",
    date: "Prophecies",
    "zotero-collection": "Zotero Collection",
  },
} as const;

export { LISTS_COPY };
