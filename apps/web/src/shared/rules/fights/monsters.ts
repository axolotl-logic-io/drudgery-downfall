import {
  DAMAGE_BY_WEAKNESS,
  MONSTERS,
  SHORTFALL_WORDS_PER_DAMAGE,
} from "@/data/features/fights/monsters.ts";
import type {
  DamageKinds,
  Monster,
  WordShortfall,
} from "@/domain/features/fights/monsters.ts";

function monsterById(id: string): Monster | undefined {
  return MONSTERS.find((monster) => monster.id === id);
}

function damageMultipliers(monster: Monster): DamageKinds {
  return DAMAGE_BY_WEAKNESS[monster.weakness];
}

function canHit(monster: Monster, work: DamageKinds): boolean {
  const { recurring, oneOff, words } = damageMultipliers(monster);
  return (
    (recurring > 0 && work.recurring > 0) ||
    (oneOff > 0 && work.oneOff + work.recurring > 0) ||
    (words > 0 && work.words > 0)
  );
}

function isWeakToWords(monster: Monster): boolean {
  return monster.weakness === "essay-words";
}

function shortfallDamage({ goal }: WordShortfall, words: number): number {
  return Math.ceil(Math.max(0, goal - words) / SHORTFALL_WORDS_PER_DAMAGE);
}

export {
  canHit,
  damageMultipliers,
  isWeakToWords,
  monsterById,
  shortfallDamage,
};
