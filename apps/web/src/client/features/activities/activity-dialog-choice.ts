import { readActivityChoicesAction } from "@/actions/activities/activity-choice-actions.ts";
import type { ActivityChoice } from "@/shared/contracts/activities.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";

// The task passages the user can link, or undefined when they couldn't be read.
type Choices = Promise<readonly ActivityChoice[] | undefined>;

type ActivityDialogChoice = (
  | { readonly kind: "add"; readonly text: string }
  | { readonly kind: "edit"; readonly item: Spell }
) & {
  readonly opener: HTMLElement | null;
  readonly choices: Choices;
};

function linkChoices(): Choices {
  return readActivityChoicesAction().catch(() => undefined);
}

export type { ActivityDialogChoice };
export { linkChoices };
