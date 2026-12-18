// The text of Grimoires, the New grimoire form and a grimoire's overview page.

import { formatCount } from "./count.ts";

export const GRIMOIRES_COPY = {
  needsName: "A grimoire needs a name.",
  nameTooLong: (maxLength: number): string =>
    `Use a shorter name, of at most ${formatCount(maxLength)} characters.`,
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

// Starting a new grimoire (src/client/features/grimoires/new-grimoire.tsx).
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
    starter: { name: "Starter", summary: "Three passages and three tasks." },
    blank: { name: "Blank", summary: "Make your own passages." },
  },
  nameLabel: "Name",
  start: "Start grimoire",
  invalid: "Check the grimoire’s name and try again.",
  invalidTemplate: "Choose a grimoire template and try again.",
  failed: "The grimoire couldn’t be started. Try again.",
  // Why a name can't be a grimoire's, as checkQuestName finds it.
  nameProblem: (problem: "missing" | "tooLong", maxLength: number): string => {
    if (problem === "tooLong") {
      return GRIMOIRES_COPY.nameTooLong(maxLength);
    }
    return GRIMOIRES_COPY.needsName;
  },
} as const;
