import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type {
  FeedbackTotals,
  MonsterDamage,
  MonsterSlayings,
} from "@/domain/features/experience/feedback-totals.ts";
import type { DamageKinds, MonsterId } from "@/domain/features/fights/monsters.ts";
import type {
  ActivityEntry,
  ActivityFacts,
  ActivityReplay,
  Belongings,
} from "@/domain/features/health/health.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { bestiaryOf } from "@/rules/features/fights/bestiary.ts";
import { activeTasks, wordsByDay } from "@/rules/features/health/midnight-damage.ts";
import type { Player } from "@/rules/features/health/player.ts";
import { replayTimeline } from "@/rules/features/health/replay-timeline.ts";
import { skirmishGains } from "@/rules/features/health/skirmish-gains.ts";
import {
  newSkirmishRun,
  ownDamage,
  type SkirmishRun,
  skirmishPart,
} from "@/rules/features/health/skirmish-run.ts";

function fightWorkOf(facts: ActivityFacts): DamageKinds {
  const tasks = activeTasks(facts.tasks);
  return {
    recurring: tasks.filter(({ cadence }) => cadence !== undefined).length,
    oneOff: tasks.filter(({ cadence, done }) => cadence === undefined && !done).length,
    words: facts.activeEssays,
  };
}

type Win = ActivityEntry & { readonly kind: "skirmish-won" };

function isWin(entry: ActivityEntry): entry is Win {
  return entry.kind === "skirmish-won";
}

function workTotals(
  { entries }: Player,
  runs: readonly SkirmishRun[],
): Pick<FeedbackTotals, "wordSaves" | "damage" | "slain"> {
  let wordSaves = 0;
  const damage = new Map<MonsterId, MonsterDamage>();
  const slain = new Map<MonsterId, MonsterSlayings>();
  for (const run of runs) {
    const { monster } = run.skirmish;
    const amount = ownDamage(run);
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
  const player: Player = { entries, health: MAX_HEALTH };
  const skirmishes = facts.skirmishes.map((skirmish) => newSkirmishRun(skirmish, now));
  const words = wordsByDay(facts.words, timeZone);
  replayTimeline(player, skirmishes, facts, words);

  const wins = entries.filter(isWin);
  const goldEarned = goldFound + wins.reduce((sum, { monster }) => sum + monster.prize.gold, 0);
  const experience = experienceOf(
    { ...counts, slaying: wins.length },
    wins.reduce((sum, entry) => sum + entry.experience, 0),
  );
  const parts = skirmishes.map((run) => skirmishPart(run, now));
  return {
    activity: {
      health: player.health,
      gold: Math.max(0, goldEarned - goldSpent),
      potions,
      experience,
      bestiary: bestiaryOf(wins, experience.circle),
      skirmish: parts.findLast(({ isFighting }) => isFighting) ?? parts.at(-1),
      skirmishDeaths: skirmishes.flatMap(({ skirmish: { id: skirmishId }, deaths }) =>
        deaths.map((at) => ({ skirmishId, at })),
      ),
      skirmishWounds: skirmishes.flatMap(({ wounds }) => wounds),
      skirmishGains: skirmishes.map((run) => skirmishGains(run, facts.events)),
      fightWork: fightWorkOf(facts),
      feedback: {
        experience: experience.experience,
        checkOffs: experience.counts["checking-off"],
        goldEarned,
        ...workTotals(player, skirmishes),
      },
    },
    entries,
    results: new Map(skirmishes.flatMap(({ results }) => [...results])),
  };
}

export { replayActivity };
