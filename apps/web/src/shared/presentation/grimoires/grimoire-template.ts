import type { ComponentProps } from "react";
import { z } from "zod";
import {
  STARTING_DATES_NAME,
  STARTING_TASKS_NAME,
  type StartingPassage,
} from "@/shared/domain/passages/passage.ts";
import { NEW_GRIMOIRE_COPY } from "@/shared/presentation/copy/grimoires.ts";
import type { Icon } from "@/shared/presentation/ui/icon.tsx";

type GrimoireTemplateId = keyof typeof NEW_GRIMOIRE_COPY.templates;

interface GrimoireTemplate {
  readonly id: GrimoireTemplateId;
  readonly name: string;
  readonly summary: string;
  readonly icon: ComponentProps<typeof Icon>["name"];
  readonly passages: readonly StartingPassage[];
}

// The starting lists for callers that create a quest without a template.
const DEFAULT_GRIMOIRE_PASSAGES: readonly [StartingPassage, StartingPassage] = [
  { name: STARTING_TASKS_NAME, type: "task" },
  { name: "Ideas", type: "plain" },
];

const [tasks, ideas]: typeof DEFAULT_GRIMOIRE_PASSAGES =
  DEFAULT_GRIMOIRE_PASSAGES;

// Built-in templates, in the order New quest offers them.
const GRIMOIRE_TEMPLATES: readonly [GrimoireTemplate, ...GrimoireTemplate[]] = [
  {
    id: "starter",
    ...NEW_GRIMOIRE_COPY.templates.starter,
    icon: "list-task",
    passages: [
      {
        ...tasks,
        items: [
          { text: "Add a task" },
          { text: "Add an idea" },
          { text: "Add a dated task" },
        ],
      },
      ideas,
      { name: STARTING_DATES_NAME, type: "date" },
    ],
  },
  {
    id: "blank",
    ...NEW_GRIMOIRE_COPY.templates.blank,
    icon: "blank-page",
    passages: [],
  },
];

const GRIMOIRE_TEMPLATE_ID = z.enum(GRIMOIRE_TEMPLATES.map(({ id }) => id));

const DEFAULT_GRIMOIRE_TEMPLATE: GrimoireTemplate = GRIMOIRE_TEMPLATES[0];

export type { GrimoireTemplateId };
export {
  DEFAULT_GRIMOIRE_PASSAGES,
  DEFAULT_GRIMOIRE_TEMPLATE,
  GRIMOIRE_TEMPLATE_ID,
  GRIMOIRE_TEMPLATES,
};
