import type { PassageKind } from "@/shared/domain/passages/passage.ts";
import type { SpellChange } from "@/shared/domain/passages/spell.ts";
import type { SplitCopy } from "@/shared/presentation/ui/editable-list-contract.ts";
import { formatCount } from "./count.ts";

const SPELL_NAMES = {
  task: { name: "task", label: "Task", withArticle: "a task" },
  date: { name: "prophecy", label: "Prophecy", withArticle: "a prophecy" },
  schedule: {
    name: "activity",
    label: "Activity",
    withArticle: "an activity",
  },
  plain: { name: "spell", label: "Spell", withArticle: "a spell" },
} as const;

function spellName(
  kind: PassageKind | undefined,
): (typeof SPELL_NAMES)[keyof typeof SPELL_NAMES] {
  if (kind === "task" || kind === "date" || kind === "schedule") {
    return SPELL_NAMES[kind];
  }
  return SPELL_NAMES.plain;
}

function spellPlural(kind: PassageKind): string {
  if (kind === "date") {
    return "prophecies";
  }
  if (kind === "schedule") {
    return "activities";
  }
  return `${spellName(kind).name}s`;
}

function itemCount(kind: PassageKind, count: number): string {
  if (count === 1) {
    return `1 ${spellName(kind).name}`;
  }
  return `${formatCount(count)} ${spellPlural(kind)}`;
}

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
    missing: "This passage or spell is unavailable.",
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
  addSpell: (kind: PassageKind): string => `Add ${spellName(kind).name}`,
  editSpell: (kind: PassageKind): string => `Edit ${spellName(kind).name}`,
  removeSpell: (kind: PassageKind): string => `Remove ${spellName(kind).name}`,
  changed: (change: SpellChange, kind: PassageKind): string | undefined => {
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
      return `${spellName(kind).label} split into ${itemCount(kind, change.texts.length)}.`;
    }
    return PASSAGES_COPY.savedChange;
  },
  split: (kind: PassageKind): SplitCopy => {
    const noun = spellName(kind).name;
    return {
      title: `Split ${noun}`,
      description: `Write each part as its own ${noun}. The parts replace this ${noun} in the same place.`,
      original: `This ${noun}`,
      parts: `New ${spellPlural(kind)}`,
      part: (number: number): string =>
        `${spellName(kind).label} ${formatCount(number)}`,
      removePart: (number: number): string =>
        `Remove ${noun} ${formatCount(number)}`,
      addPart: `Add another ${noun}`,
      pasteHint: `Paste several lines to make ${spellName(kind).withArticle} from each.`,
      submit: (count: number): string => `Split into ${itemCount(kind, count)}`,
      cancel: "Cancel",
      close: "Close",
      failed: "The split couldn’t be saved. Try again.",
    };
  },
  move: (kind: PassageKind) => {
    const noun = spellName(kind).name;
    return {
      title: `Move ${noun}`,
      menu: `Move ${noun}…`,
      description: `Choose a passage in this grimoire or another. The ${noun} goes to the end of it.`,
      original: `This ${noun}`,
    };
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
    {
      name: passage,
      type: kind,
    }: { readonly name: string; readonly type: PassageKind },
    from: string,
    to: string,
    count: number,
  ): string => {
    if (count === 0) {
      return `${passage} will leave ${from} for ${to}.`;
    }
    return `${passage} and its ${itemCount(kind, count)} will leave ${from} for ${to}.`;
  },
  cancel: "Cancel",
  close: "Close",
  done: "Done",
  saveEdit: "Save",
  actions: (kind: PassageKind): string =>
    `Actions for this ${spellName(kind).name}`,
  spellName,
  itemCount,
  typeTooLong:
    "Some spells are too long for that kind. Shorten them to one line of 200 characters or fewer first.",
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
    date: "Prophecies",
    schedule: "Schedule",
    "zotero-collection": "Zotero Collection",
  },
} as const;

export { PASSAGES_COPY };
