import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import type { PassagePin } from "@/shared/domain/passages/passage-pin-layout.ts";

interface GrimoirePin extends PassagePin<GrimoireId> {
  // null follows the grimoire's pinned passages. An empty selection shows none.
  readonly shownPassageIds: readonly PassageId[] | null;
}

export type { GrimoirePin };
