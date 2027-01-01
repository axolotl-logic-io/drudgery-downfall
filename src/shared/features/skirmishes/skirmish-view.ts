import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { SkirmishGains } from "@/domain/features/health/health.ts";
import type { PotionKind } from "@/domain/features/potions/potions.ts";
import type {
  FighterId,
  SkirmishCode,
  SkirmishId,
  SkirmishOutcome,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { FightMode } from "@/shared/constants/fights.ts";

interface NamedFighter {
  readonly id: FighterId;
  readonly name: string;
}

interface SkirmishFighter extends NamedFighter {
  readonly health: number;
  readonly isHost: boolean;
}

type BattleLogLine = { readonly at: number } & (
  | { readonly kind: "began" | "idle" | "defeated" }
  | { readonly kind: "joined" | "left"; readonly fighter: NamedFighter }
  | {
      readonly kind: "damage";
      readonly fighters: readonly NamedFighter[];
      readonly damage: number;
    }
  | {
      readonly kind: "potion";
      readonly potion: PotionKind;
      readonly by: NamedFighter;
      readonly on: NamedFighter;
      readonly restored: number;
    }
  | { readonly kind: "break"; readonly doomed: readonly NamedFighter[] }
  | { readonly kind: "attack"; readonly round: number; readonly died: readonly NamedFighter[] }
  | {
      readonly kind: "midnight";
      readonly fighter: NamedFighter;
      readonly damage: number;
      readonly died: boolean;
    }
  | { readonly kind: "slain"; readonly by: NamedFighter | undefined }
  | { readonly kind: "host-fled" }
);

/** What anyone with the code can see. It goes to signed-out viewers as JSON. */
interface SkirmishView {
  readonly code: SkirmishCode;
  readonly monster: Monster;
  /** The timer of a live fight. A correspondence fight has none. */
  readonly schedule: TimerSchedule | undefined;
  readonly host: NamedFighter | undefined;
  readonly isOpen: boolean;
  readonly round: number | undefined;
  readonly hitPointsLeft: number;
  /** Lowest health first. */
  readonly fighters: readonly SkirmishFighter[];
  readonly log: readonly BattleLogLine[];
  readonly outcome: SkirmishOutcome | undefined;
  /** When the server worked this out, so a page can keep the newest. */
  readonly readAt: number;
}

/** What the skirmish is to the person who looks at it. */
interface SkirmishViewer {
  readonly skirmish: SkirmishId;
  readonly standing: "stranger" | "fighting" | "fled" | "removed";
  readonly fighter: FighterId | undefined;
  readonly isHost: boolean;
  readonly damage: number;
  /** Left out for someone who never fought in it. */
  readonly gains: SkirmishGains | undefined;
}

/** What someone needs to know to return to their skirmish, or to flee from it. */
interface SkirmishInProgress {
  readonly id: SkirmishId;
  readonly code: SkirmishCode;
  readonly monster: Monster;
  readonly mode: FightMode;
  readonly hitPointsLeft: number;
  readonly isHost: boolean;
  readonly fighterCount: number;
}

function fightMode({ schedule }: Pick<SkirmishView, "schedule">): FightMode {
  return schedule === undefined ? "correspondence" : "live";
}

export type {
  BattleLogLine,
  NamedFighter,
  SkirmishFighter,
  SkirmishInProgress,
  SkirmishView,
  SkirmishViewer,
};
export { fightMode };
