import type { GoalSharing } from "@/domain/features/goals/membership.ts";
import type { Translate } from "@/i18n/translate.ts";

interface GoalChoice {
  readonly id: string;
  readonly name: string;
  readonly sharing: GoalSharing;
}

function sharedName(t: Translate, { name, sharing }: Pick<GoalChoice, "name" | "sharing">): string {
  switch (sharing.kind) {
    case "shared":
      return t("goalSharing.options.shared", { name });
    case "joined":
      return t("goalSharing.options.joined", {
        name,
        owner: sharing.owner,
      });
    default:
      return name;
  }
}

function goalOption(
  t: Translate,
  { id, name, sharing }: GoalChoice,
  isDisabled = false,
): { value: string; label: string; disabled: boolean } {
  return {
    value: id,
    label: sharedName(t, { name, sharing }),
    disabled: isDisabled,
  };
}

export type { GoalChoice };
export { goalOption };
