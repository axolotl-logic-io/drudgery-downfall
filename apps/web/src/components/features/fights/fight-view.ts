import type { Route } from "next";
import { STREAKS_ID } from "@/components/features/streaks/streaks-id.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import type { DamageKinds } from "@/domain/features/fights/monsters.ts";
import type {
  Activity,
  AtStake,
  FightResult,
} from "@/domain/features/health/health.ts";

// Where to go to clear a blocker, and what the link says.
interface BlockerAction {
  readonly label: string;
  readonly href: Route;
}

// Why a fight can't start or be joined, with the way past it when the user
// can take one elsewhere.
interface FightBlocker {
  readonly text: string;
  readonly action: BlockerAction | undefined;
}

// A Fight card's state: the fight in progress, or the last one's result,
// the tasks a new fight would cover, tonight's damage at stake and what
// stops the user starting or joining one.
interface FightView {
  readonly fight: FightInProgress | undefined;
  readonly result: FightResult | undefined;
  readonly work: DamageKinds;
  readonly atStake: readonly AtStake[];
  readonly blockers: readonly FightBlocker[];
}

function healBlocker(text: string): FightBlocker {
  return {
    text,
    action: { label: FIGHTS_COPY.healAction, href: `/#${STREAKS_ID}` },
  };
}

function fightView(activity: Activity): FightView {
  const { fight, fightResult, health } = activity;
  const blockers: FightBlocker[] = [];
  if (fight === undefined && health === 0) {
    blockers.push(healBlocker(FIGHTS_COPY.noHealth));
  }
  return {
    fight,
    result: fightResult,
    work: activity.badlandsFightWork,
    atStake: activity.atStake,
    blockers,
  };
}

export type { FightBlocker, FightView };
export { fightView };
