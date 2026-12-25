// The text of Grimoires, the New grimoire form and a grimoire's overview page.

import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { characterLimit, formatCount } from "@/copy/shared/count.ts";

const GRIMOIRES_COPY = {
  needsName: "A grimoire needs a name.",
  singleLineName: "Keep the grimoire name on one line.",
  nameHint: characterLimit(GRIMOIRE_NAME_MAX),
  nameTooLong: (maxLength: number): string =>
    `Use a shorter name, of at most ${formatCount(maxLength)} characters.`,
  // Words the message of an issue from GRIMOIRE_NAME.
  nameProblem: (problem: string | undefined): string => {
    if (problem === "multiLine") {
      return GRIMOIRES_COPY.singleLineName;
    }
    if (problem === "tooLong") {
      return GRIMOIRES_COPY.nameTooLong(GRIMOIRE_NAME_MAX);
    }
    return GRIMOIRES_COPY.needsName;
  },
  motivationLabel: "Why do you want to start this grimoire?",
  motivationHint: "Optional. Say what makes this grimoire matter to you.",
} as const;

const GRIMOIRE_COPY = {
  settings: "Grimoire settings",
  closeSettings: "Close grimoire settings",
  nameLabel: "Grimoire name",
  saveName: "Save name",
  cancelName: "Cancel",
  unavailable: "This grimoire is no longer available.",
  nameSaved: "Grimoire name saved.",
  nameFailed: "The grimoire’s name couldn’t be saved. Try again.",
} as const;

// Starting a new grimoire (src/components/features/grimoires/new-grimoire.tsx).
const NEW_GRIMOIRE_COPY = {
  open: "New grimoire",
  title: "New grimoire",
  close: "Close",
  cancel: "Cancel",
  nameLabel: "Name",
  start: "Start grimoire",
  invalid: "Check the grimoire’s name and try again.",
  motivationTooLong: (maxLength: number): string =>
    `Use a shorter Why, of at most ${formatCount(maxLength)} characters.`,
  failed: "The grimoire couldn’t be started. Try again.",
} as const;

export { GRIMOIRE_COPY, GRIMOIRES_COPY, NEW_GRIMOIRE_COPY };
