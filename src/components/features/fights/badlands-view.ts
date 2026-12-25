import type { FightView } from "@/components/features/fights/fight-view.ts";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";

// What the Badlands page shows.
interface BadlandsView extends Pick<FightView, "work" | "needsHealing"> {
  readonly fight: FightInProgress | undefined;
  readonly withinReach: readonly BestiaryRow[];
  readonly lockedCircles: readonly number[];
}

export type { BadlandsView };
