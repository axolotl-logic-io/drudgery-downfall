import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import type { FightView } from "@/shared/features/fights/fight-view.ts";

interface BadlandsView extends Pick<FightView, "work" | "needsHealing"> {
  readonly fight: FightInProgress | undefined;
  readonly withinReach: readonly BestiaryRow[];
  readonly lockedCircles: readonly number[];
}

export type { BadlandsView };
