// The text of Grimoires, the New grimoire form and a grimoire's overview page.

import { GRIMOIRE_NAME_MAX_LENGTH } from "@/constants/features/grimoires/grimoires.ts";
import { formatCount } from "@/copy/shared/count.ts";

export const GRIMOIRES_COPY = {
  needsName: "A grimoire needs a name.",
  singleLineName: "Keep the grimoire name on one line.",
  nameTooLong: (maxLength: number): string =>
    `Use a shorter name, of at most ${formatCount(maxLength)} characters.`,
  // Words the message of an issue from GRIMOIRE_NAME.
  nameProblem: (problem: string | undefined): string => {
    if (problem === "multiLine") {
      return GRIMOIRES_COPY.singleLineName;
    }
    if (problem === "tooLong") {
      return GRIMOIRES_COPY.nameTooLong(GRIMOIRE_NAME_MAX_LENGTH);
    }
    return GRIMOIRES_COPY.needsName;
  },
  motivationLabel: "Why do you want to start this grimoire?",
  motivationHint: "Optional. Say what makes this grimoire matter to you.",
} as const;

export const GRIMOIRE_COPY = {
  settings: "Grimoire settings",
  closeSettings: "Close grimoire settings",
  titleLabel: "Grimoire name",
  saveTitle: "Save name",
  cancelTitle: "Cancel name edit",
  titleSaved: "Grimoire name saved.",
} as const;

// Starting a new grimoire (src/components/features/grimoires/new-grimoire.tsx).
export const NEW_GRIMOIRE_COPY = {
  open: "New grimoire",
  title: "New grimoire",
  close: "Cancel the new grimoire",
  steps: "Steps",
  template: "Template",
  templateLegend: "Grimoire template",
  details: "Details",
  detailsTitle: (template: string): string => `New ${template} grimoire`,
  cancel: "Cancel",
  next: "Next",
  back: "Back",
  noPassages: "No passages",
  templates: {
    starter: { name: "Starter", summary: "Two passages and two tasks." },
    blank: { name: "Blank", summary: "Make your own passages." },
  },
  nameLabel: "Name",
  start: "Start grimoire",
  invalid: "Check the grimoire’s name and try again.",
  invalidTemplate: "Choose a grimoire template and try again.",
  motivationTooLong: (maxLength: number): string =>
    `Use a shorter Why, of at most ${formatCount(maxLength)} characters.`,
  failed: "The grimoire couldn’t be started. Try again.",
} as const;
