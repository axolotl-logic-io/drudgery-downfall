import type { FightView } from "@/components/features/fights/fight-view.ts";
import type { BestiaryRow } from "@/shared/domain/fights/bestiary.ts";
import type { FightInProgress } from "@/shared/domain/fights/fight.ts";

// What the Badlands page shows. It names presentation types (FightView's
// blockers), so it lives here rather than in shared/domain.
interface BadlandsView extends Pick<FightView, "work" | "blockers"> {
  readonly fight: FightInProgress | undefined;
  readonly withinReach: readonly BestiaryRow[];
  readonly lockedCircles: readonly number[];
}

export type { BadlandsView };
