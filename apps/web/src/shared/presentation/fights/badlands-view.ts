import type { BestiaryRow } from "@/shared/domain/fights/bestiary.ts";
import type { FightInProgress } from "@/shared/domain/fights/fight.ts";
import type { FightView } from "@/shared/presentation/fights/fight-view.ts";

// What the Badlands page shows. It names presentation types (FightView's
// blockers), so it lives here rather than in shared/contracts.
interface BadlandsView extends Pick<FightView, "work" | "blockers"> {
  readonly fight: FightInProgress | undefined;
  readonly withinReach: readonly BestiaryRow[];
  readonly lockedCircles: readonly number[];
}

export type { BadlandsView };
