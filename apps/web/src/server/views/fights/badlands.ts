import type { BestiaryRow } from "@/shared/domain/fights/bestiary.ts";
import type { FightInProgress } from "@/shared/domain/fights/fight.ts";
import { type FightView, fightView } from "@/shared/presentation/fights/fight-view.ts";
import { readActivityNow } from "@/server/reads/health/health-store.ts";
import type { UserId } from "@/shared/domain/ids.ts";

interface BadlandsView extends Pick<FightView, "work" | "blockers"> {
  readonly fight: FightInProgress | undefined;
  readonly withinReach: readonly BestiaryRow[];
  readonly lockedCircles: readonly number[];
}

async function readBadlands(user: UserId): Promise<BadlandsView> {
  const activity = await readActivityNow(user);
  const { rows } = activity.bestiary;
  return {
    ...fightView(activity),
    withinReach: rows.filter(({ locked }) => !locked),
    lockedCircles: rows
      .filter(({ locked }) => locked)
      .map(({ monster }) => monster.circle),
  };
}

export type { BadlandsView };
export { readBadlands };
