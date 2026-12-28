import type { UserId } from "@/domain/shared/ids.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import type { BadlandsView } from "@/shared/features/fights/badlands-view.ts";
import { fightView } from "@/shared/features/fights/fight-view.ts";

async function readBadlands(user: UserId): Promise<BadlandsView> {
  const activity = await readActivityNow(user);
  const { fight, work, needsHealing } = fightView(activity);
  const { bestiary } = activity;
  return {
    fight,
    work,
    needsHealing,
    withinReach: bestiary.filter(({ locked }) => !locked),
    lockedCircles: bestiary
      .filter(({ locked }) => locked)
      .map(({ monster }) => monster.circle),
  };
}

export { readBadlands };
