import type { EventCounts } from "@/domain/experience/experience.ts";
import { FIGHT_ID, FIGHTER_ID, type Fight } from "@/domain/fights/fight.ts";
import type { Monster, MonsterId } from "@/domain/fights/monsters.ts";
import type { Activity, ActivityFacts } from "@/domain/health/health.ts";
import { monsterById } from "@/shared/rules/fights/monsters.ts";
import { replayActivity } from "@/shared/rules/health/health.ts";

function fixtureMonster(id: MonsterId): Monster {
  const monster = monsterById(id);
  if (monster === undefined) {
    throw new Error(`Missing monster ${id}`);
  }
  return monster;
}

type FixtureActivityFacts = ActivityFacts & { readonly counts: EventCounts };

function fixtureActivity({ counts, ...facts }: FixtureActivityFacts): Activity {
  return replayActivity(facts, counts).activity;
}

const GNOME = fixtureMonster("gnome");
const GLUTTON = fixtureMonster("glutton");
const EXAMPLE_FIGHT_ID = FIGHT_ID.parse("6a12f405-0462-4ef5-b12a-fdec8273ed22");

function fixtureFight(startedAt: Date): Fight {
  return {
    id: EXAMPLE_FIGHT_ID,
    monster: GLUTTON,
    startedAt,
    fledAt: null,
    fighters: [
      {
        id: FIGHTER_ID.parse(EXAMPLE_FIGHT_ID),
        joinedAt: startedAt,
        leftAt: null,
        reason: null,
      },
    ],
  };
}

export type { FixtureActivityFacts };
export { fixtureActivity, fixtureFight, fixtureMonster, GLUTTON, GNOME };
