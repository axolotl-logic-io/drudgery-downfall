import {
  DAMAGE_BY_WEAKNESS,
  MONSTERS,
  SHORTFALL_WORDS_PER_DAMAGE,
  WORDS_PER_HIT,
} from "@/data/features/fights/monsters.ts";
import type { DamageKinds, Monster, WordShortfall } from "@/domain/features/fights/monsters.ts";

function monsterById(id: string): Monster | undefined {
  return MONSTERS.find((monster) => monster.id === id);
}

function damageMultipliers(monster: Monster): DamageKinds {
  return DAMAGE_BY_WEAKNESS[monster.weakness];
}

/** The damage of any completed subgoal, repeatable or not. */
function checkOffDamage(monster: Monster): number {
  return damageMultipliers(monster).checkOffs;
}

function wordDamage(monster: Monster, words: number): number {
  return (words * damageMultipliers(monster).words) / WORDS_PER_HIT;
}

function canHit(monster: Monster, work: DamageKinds): boolean {
  const { checkOffs, words } = damageMultipliers(monster);
  return (checkOffs > 0 && work.checkOffs > 0) || (words > 0 && work.words > 0);
}

function shortfallDamage({ goal }: WordShortfall, words: number): number {
  return Math.ceil(Math.max(0, goal - words) / SHORTFALL_WORDS_PER_DAMAGE);
}

export { canHit, checkOffDamage, monsterById, shortfallDamage, wordDamage };
