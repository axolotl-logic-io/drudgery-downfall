import { GRIMOIRE_SHARING_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";

interface GrimoireChoice {
  readonly id: string;
  readonly name: string;
  readonly sharing: GrimoireSharing;
}

function grimoireOption(
  { id, name, sharing }: GrimoireChoice,
  isDisabled = false,
): { value: string; label: string; disabled: boolean } {
  return {
    value: id,
    label: GRIMOIRE_SHARING_COPY.option(name, sharing),
    disabled: isDisabled,
  };
}

export type { GrimoireChoice };
export { grimoireOption };
