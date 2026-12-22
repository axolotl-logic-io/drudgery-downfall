import type { BadlandsView } from "@/components/features/fights/badlands-view.ts";
import { fightView } from "@/components/features/fights/fight-view.ts";
import { readActivityNow } from "@/server/reads/health/health-store.ts";
import type { UserId } from "@/shared/domain/ids.ts";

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

export { readBadlands };
