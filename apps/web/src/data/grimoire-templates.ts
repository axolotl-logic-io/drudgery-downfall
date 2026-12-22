import type { GrimoireTemplate } from "@/domain/grimoires/grimoire-template.ts";
import type {
  PassageSettings,
  StartingPassage,
} from "@/domain/passages/passage.ts";

const STARTING_TASKS_NAME = "Tasks";
// The name older Lives gave that passage, which stays in their data.
const LEGACY_LIFE_TASKS_NAME = "Spells";

// The starting lists for callers that create a quest without a template.
const DEFAULT_GRIMOIRE_PASSAGES: readonly [StartingPassage, StartingPassage] = [
  { name: STARTING_TASKS_NAME, type: "task" },
  { name: "Ideas", type: "task" },
];

const [tasks, ideas]: typeof DEFAULT_GRIMOIRE_PASSAGES =
  DEFAULT_GRIMOIRE_PASSAGES;

// Built-in templates, in the order New quest offers them.
const GRIMOIRE_TEMPLATES: readonly [GrimoireTemplate, ...GrimoireTemplate[]] = [
  {
    id: "starter",
    passages: [
      {
        ...tasks,
        items: [{ text: "Add a task" }, { text: "Add an idea" }],
      },
      ideas,
    ],
  },
  { id: "blank", passages: [] },
];

const DEFAULT_GRIMOIRE_TEMPLATE: GrimoireTemplate = GRIMOIRE_TEMPLATES[0];

// The passages a new Life starts with, in order.
const LIFE_STARTING_PASSAGES: readonly PassageSettings[] = [
  { name: STARTING_TASKS_NAME, type: "task" },
];

export {
  DEFAULT_GRIMOIRE_PASSAGES,
  DEFAULT_GRIMOIRE_TEMPLATE,
  GRIMOIRE_TEMPLATES,
  LEGACY_LIFE_TASKS_NAME,
  LIFE_STARTING_PASSAGES,
  STARTING_TASKS_NAME,
};
