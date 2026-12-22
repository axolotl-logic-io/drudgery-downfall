import type { GrimoireEntry } from "@/shared/domain/grimoires/grimoire-entry.ts";
import type { MoveGrimoire } from "@/shared/domain/passages/move-choices.ts";

interface GrimoireListEntry extends GrimoireEntry {
  readonly activity: string;
  readonly resting: boolean;
}

const NO_MOVE_GRIMOIRES: readonly MoveGrimoire[] = [];

export type { GrimoireListEntry };
export { NO_MOVE_GRIMOIRES };
