// The text of Grimoires, the New grimoire form and a grimoire's overview page.

import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { formatCount } from "@/copy/shared/count.ts";

const GRIMOIRES_COPY = {
  needsName: "A grimoire needs a name.",
  singleLineName: "Keep the grimoire name on one line.",
  nameHint: `Up to ${formatCount(GRIMOIRE_NAME_MAX)} characters.`,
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
  titleLabel: "Grimoire name",
  saveTitle: "Save name",
  cancelTitle: "Cancel",
  unavailable: "This grimoire is no longer available.",
  titleSaved: "Grimoire name saved.",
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
