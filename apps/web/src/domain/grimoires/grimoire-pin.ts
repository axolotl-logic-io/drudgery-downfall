import type { GrimoireId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import type { PassagePin } from "@/domain/passages/passage-pin-layout.ts";

interface GrimoirePin extends PassagePin<GrimoireId> {
  // null follows the grimoire's pinned passages. An empty selection shows none.
  readonly shownPassageIds: readonly PassageId[] | null;
}

export type { GrimoirePin };
