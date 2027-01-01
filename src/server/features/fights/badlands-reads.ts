import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { isSkirmishMonster } from "@/rules/features/fights/monsters.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readSkirmishInProgress } from "@/server/features/skirmishes/skirmish-reads.ts";
import type { BadlandsView, MonsterGroup } from "@/shared/features/fights/badlands-view.ts";
import { fightView } from "@/shared/features/fights/fight-view.ts";

function monsterGroup(rows: readonly BestiaryRow[]): MonsterGroup {
  return {
    withinReach: rows.filter(({ locked }) => !locked),
    lockedCircles: rows.filter(({ locked }) => locked).map(({ monster }) => monster.circle),
  };
}

async function readBadlands(user: UserId): Promise<BadlandsView> {
  const activity = await readActivityNow(user);
  const { fight, work, needsHealing } = fightView(activity);
  const { bestiary, skirmish } = activity;
  return {
    fight,
    work,
    needsHealing,
    skirmish:
      skirmish?.isFighting === true ? await readSkirmishInProgress(user, skirmish.id) : undefined,
    fightMonsters: monsterGroup(bestiary.filter(({ monster }) => !isSkirmishMonster(monster))),
    skirmishMonsters: monsterGroup(bestiary.filter(({ monster }) => isSkirmishMonster(monster))),
  };
}

export { readBadlands };
