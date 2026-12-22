import type { GrimoireSharing } from "@/shared/contracts/grimoires/membership.ts";
import { GRIMOIRE_SHARING_COPY } from "@/shared/presentation/copy/grimoire-members.ts";

interface GrimoireChoice {
  readonly id: string;
  readonly name: string;
  readonly sharing: GrimoireSharing;
}

function grimoireOption(
  { id, name, sharing }: GrimoireChoice,
  disabled = false,
): { value: string; label: string; disabled: boolean } {
  return {
    value: id,
    label: GRIMOIRE_SHARING_COPY.option(name, sharing),
    disabled,
  };
}

export type { GrimoireChoice };
export { grimoireOption };
