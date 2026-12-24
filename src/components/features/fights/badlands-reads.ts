import type { BadlandsView } from "@/components/features/fights/badlands-view.ts";
import { fightView } from "@/components/features/fights/fight-view.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";

async function readBadlands(user: UserId): Promise<BadlandsView> {
  const activity = await readActivityNow(user);
  const { bestiary } = activity;
  return {
    ...fightView(activity),
    withinReach: bestiary.filter(({ locked }) => !locked),
    lockedCircles: bestiary
      .filter(({ locked }) => locked)
      .map(({ monster }) => monster.circle),
  };
}

export { readBadlands };
