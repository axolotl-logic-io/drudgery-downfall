import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import type { Translate } from "@/i18n/translate.ts";

interface GrimoireChoice {
  readonly id: string;
  readonly name: string;
  readonly sharing: GrimoireSharing;
}

function sharedName(
  t: Translate,
  { name, sharing }: Pick<GrimoireChoice, "name" | "sharing">,
): string {
  switch (sharing.kind) {
    case "shared":
      return t("grimoireSharing.options.shared", { name });
    case "joined":
      return t("grimoireSharing.options.joined", {
        name,
        owner: sharing.owner,
      });
    default:
      return name;
  }
}

function grimoireOption(
  t: Translate,
  { id, name, sharing }: GrimoireChoice,
  isDisabled = false,
): { value: string; label: string; disabled: boolean } {
  return {
    value: id,
    label: sharedName(t, { name, sharing }),
    disabled: isDisabled,
  };
}

export type { GrimoireChoice };
export { grimoireOption };
