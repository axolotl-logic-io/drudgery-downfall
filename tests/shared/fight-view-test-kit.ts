import type { Monster, MonsterId } from "@/domain/features/fights/monsters.ts";
import { monsterById } from "@/rules/features/fights/monsters.ts";

function sampleMonster(id: MonsterId): Monster {
  const monster = monsterById(id);
  if (monster === undefined) {
    throw new Error(`Missing monster ${id}`);
  }
  return monster;
}

const GNOME = sampleMonster("gnome");
const GLUTTON = sampleMonster("glutton");
const TROGLODYTE = sampleMonster("troglodyte");

export { GLUTTON, GNOME, sampleMonster, TROGLODYTE };
