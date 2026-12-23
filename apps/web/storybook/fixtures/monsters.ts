import type { Monster, MonsterId } from "@/domain/features/fights/monsters.ts";
import { monsterById } from "@/rules/features/fights/monsters.ts";

// The monsters of the first three circles, for the stories of fights.

function requireMonster(id: MonsterId): Monster {
  const monster = monsterById(id);
  if (monster === undefined) {
    throw new Error(`Missing monster fixture: ${id}`);
  }
  return monster;
}

const GNOME: Monster = requireMonster("gnome");
const GLUTTON: Monster = requireMonster("glutton");
const TROGLODYTE: Monster = requireMonster("troglodyte");

export { GLUTTON, GNOME, TROGLODYTE };
