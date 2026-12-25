import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface GrimoirePin extends PassagePin<GrimoireId> {
  readonly shownPassageIds: readonly PassageId[] | null;
}

export type { GrimoirePin };
