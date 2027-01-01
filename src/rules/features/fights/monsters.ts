import {
  DAMAGE_BY_WEAKNESS,
  MONSTERS,
  SHORTFALL_WORDS_PER_DAMAGE,
} from "@/data/features/fights/monsters.ts";
import type {
  DamageKinds,
  Monster,
  SkirmishMonster,
  WordShortfall,
} from "@/domain/features/fights/monsters.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";

function monsterById(id: string): Monster | undefined {
  return MONSTERS.find((monster) => monster.id === id);
}

function isSkirmishMonster(monster: Monster): monster is SkirmishMonster {
  return monster.skirmish !== undefined;
}

function skirmishMonsterById(id: string): SkirmishMonster | undefined {
  return MONSTERS.filter(isSkirmishMonster).find((monster) => monster.id === id);
}

function damageMultipliers(monster: Monster): DamageKinds {
  return DAMAGE_BY_WEAKNESS[monster.weakness];
}

function checkOffDamage(monster: Monster, cadence: Cadence | undefined): number {
  const { recurring, oneOff } = damageMultipliers(monster);
  return cadence === undefined ? oneOff : recurring;
}

function canHit(monster: Monster, work: DamageKinds): boolean {
  const { recurring, oneOff, words } = damageMultipliers(monster);
  return (
    (recurring > 0 && work.recurring > 0) ||
    (oneOff > 0 && work.oneOff + work.recurring > 0) ||
    (words > 0 && work.words > 0)
  );
}

function shortfallDamage({ goal }: WordShortfall, words: number): number {
  return Math.ceil(Math.max(0, goal - words) / SHORTFALL_WORDS_PER_DAMAGE);
}

export {
  canHit,
  checkOffDamage,
  damageMultipliers,
  isSkirmishMonster,
  monsterById,
  shortfallDamage,
  skirmishMonsterById,
};
