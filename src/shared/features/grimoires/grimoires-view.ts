import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";
import type { GrimoirePin } from "@/domain/features/grimoires/grimoire-pin.ts";
import type { GrimoireSearch } from "@/domain/features/grimoires/grimoire-search.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";

interface GrimoireFolio {
  readonly id: GrimoireId;
  readonly passages: readonly PassageSummary[];
  readonly defaultPassages: readonly PassageId[];
  readonly tallies: TallyGrimoire | undefined;
}

interface GrimoiresBrowsing {
  readonly entries: readonly GrimoireListEntry[];
  readonly pins: readonly GrimoirePin[];
  readonly folios: readonly GrimoireFolio[];
}

interface GrimoiresProps {
  readonly query: string;
  readonly browsing: GrimoiresBrowsing | undefined;
  readonly found: GrimoireSearch | undefined;
}

export type { GrimoireFolio, GrimoiresBrowsing, GrimoiresProps };
