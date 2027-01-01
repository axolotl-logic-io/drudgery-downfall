import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import type { FightView } from "@/shared/features/fights/fight-view.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";

interface MonsterGroup {
  readonly withinReach: readonly BestiaryRow[];
  readonly lockedCircles: readonly number[];
}

interface BadlandsView extends Pick<FightView, "work" | "needsHealing"> {
  readonly fight: FightInProgress | undefined;
  readonly skirmish: SkirmishInProgress | undefined;
  readonly fightMonsters: MonsterGroup;
  readonly skirmishMonsters: MonsterGroup;
}

export type { BadlandsView, MonsterGroup };
