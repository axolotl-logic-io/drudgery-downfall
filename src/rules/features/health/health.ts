import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type {
  FeedbackTotals,
  MonsterDamage,
  MonsterSlayings,
} from "@/domain/features/experience/feedback-totals.ts";
import type { DamageKinds, Monster, MonsterId } from "@/domain/features/fights/monsters.ts";
import type {
  ActivityEntry,
  ActivityFacts,
  ActivityReplay,
  Belongings,
} from "@/domain/features/health/health.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { bestiaryOf } from "@/rules/features/fights/bestiary.ts";
import {
  damageDealt,
  fightInProgress,
  newBattle,
  type Player,
} from "@/rules/features/health/battle.ts";
import { activeTasks, wordsByDay } from "@/rules/features/health/midnight-damage.ts";
import { replayTimeline } from "@/rules/features/health/replay-timeline.ts";
import { newSkirmishRun, ownDamage, skirmishPart } from "@/rules/features/health/skirmish-run.ts";

function badlandsFightWorkOf(facts: ActivityFacts): DamageKinds {
  const tasks = activeTasks(facts.tasks);
  return {
    recurring: tasks.filter(({ cadence }) => cadence !== undefined).length,
    oneOff: tasks.filter(({ cadence, done }) => cadence === undefined && !done).length,
    words: facts.activeEssays,
  };
}

interface Dealt {
  readonly monster: Monster;
  readonly amount: number;
}

type Win = ActivityEntry & { readonly kind: "slaying" | "skirmish-won" };

function isWin(entry: ActivityEntry): entry is Win {
  return entry.kind === "slaying" || entry.kind === "skirmish-won";
}

function workTotals(
  { entries }: Player,
  dealt: readonly Dealt[],
): Pick<FeedbackTotals, "wordSaves" | "damage" | "slain"> {
  let wordSaves = 0;
  const damage = new Map<MonsterId, MonsterDamage>();
  const slain = new Map<MonsterId, MonsterSlayings>();
  for (const { monster, amount } of dealt) {
    if (amount > 0) {
      const { id, name } = monster;
      const total = (damage.get(id)?.amount ?? 0) + amount;
      damage.set(id, { monster: { id, name }, amount: total });
    }
  }
  for (const entry of entries) {
    if (entry.kind === "word-save") {
      wordSaves += 1;
    } else if (isWin(entry)) {
      const { id, name } = entry.monster;
      const count = (slain.get(id)?.count ?? 0) + 1;
      slain.set(id, { monster: { id, name }, count });
    }
  }
  return {
    wordSaves,
    damage: [...damage.values()],
    slain: [...slain.values()],
  };
}

function replayActivity(
  facts: ActivityFacts,
  { counts, goldFound, goldSpent, potions }: Belongings,
): ActivityReplay {
  const { timeZone, now } = facts;
  const entries: ActivityEntry[] = [];
  const player: Player = {
    entries,
    engaged: new Set(),
    health: MAX_HEALTH,
  };
  const battles = facts.fights.map((fight) => newBattle(fight));
  const skirmishes = facts.skirmishes.map((skirmish) => newSkirmishRun(skirmish, now));
  const words = wordsByDay(facts.words, timeZone);
  replayTimeline(player, { battles, skirmishes }, facts, words);

  const inProgress = battles
    .filter((battle) => player.engaged.has(battle))
    .map((battle) => fightInProgress(battle));
  const wins = entries.filter(isWin);
  const goldEarned = goldFound + wins.reduce((sum, { monster }) => sum + monster.prize.gold, 0);
  const experience = experienceOf(
    { ...counts, slaying: wins.length },
    wins.reduce((sum, entry) => sum + entry.experience, 0),
  );
  const latestSkirmish = skirmishes.at(-1);
  return {
    activity: {
      health: player.health,
      gold: Math.max(0, goldEarned - goldSpent),
      potions,
      experience,
      bestiary: bestiaryOf(wins, experience.circle),
      fight: inProgress.at(-1),
      fightResult: player.latest?.result,
      skirmish: latestSkirmish && skirmishPart(latestSkirmish, now),
      skirmishDeaths: skirmishes.flatMap(({ skirmish: { id: skirmishId }, deaths }) =>
        deaths.map((at) => ({ skirmishId, at })),
      ),
      badlandsFightWork: badlandsFightWorkOf(facts),
      feedback: {
        experience: experience.experience,
        checkOffs: experience.counts["checking-off"],
        goldEarned,
        ...workTotals(player, [
          ...battles.map((battle) => ({
            monster: battle.fight.monster,
            amount: damageDealt(battle),
          })),
          ...skirmishes.map((run) => ({ monster: run.skirmish.monster, amount: ownDamage(run) })),
        ]),
      },
    },
    entries,
    results: new Map(
      battles.flatMap(({ fight, ended }) => {
        if (ended === undefined) {
          return [];
        }
        return [[fight.id, ended]];
      }),
    ),
  };
}

export { replayActivity };
