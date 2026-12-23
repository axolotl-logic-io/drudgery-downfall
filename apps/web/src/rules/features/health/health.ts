// Replays health and fights from their facts.
// Missed periods replay at their original times. A late
// check-off counts inside its period, with healing at the time it was made.

import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { EventCounts } from "@/domain/features/experience/experience.ts";
import type {
  FeedbackTotals,
  MonsterDamage,
  MonsterSlayings,
} from "@/domain/features/experience/feedback-totals.ts";
import type {
  DamageKinds,
  MonsterId,
} from "@/domain/features/fights/monsters.ts";
import type {
  ActivityEntry,
  ActivityFacts,
  ActivityReplay,
} from "@/domain/features/health/health.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { bestiaryOf } from "@/rules/features/fights/bestiary.ts";
import {
  fightInProgress,
  newBattle,
  type Player,
} from "@/rules/features/health/battle.ts";
import {
  activeTasks,
  atStakeTonight,
  wordsByDay,
} from "@/rules/features/health/midnight-damage.ts";
import { replayTimeline } from "@/rules/features/health/replay-timeline.ts";
import { localDate } from "@/util/shared/local-date.ts";

// The user's work that can hit a monster in the Badlands.
function badlandsFightWorkOf(facts: ActivityFacts): DamageKinds {
  const tasks = activeTasks(facts.tasks);
  return {
    recurring: tasks.filter(({ cadence }) => cadence !== undefined).length,
    oneOff: tasks.filter(({ cadence, done }) => cadence === undefined && !done)
      .length,
    words: facts.activeEssays,
  };
}

// Healing is the amount actually restored after the cap, and a hit can deal
// fractional damage.
function workTotals(
  entries: readonly ActivityEntry[],
): Omit<FeedbackTotals, "experience" | "checkOffs"> {
  let healing = 0;
  let wordSaves = 0;
  const damage = new Map<MonsterId, MonsterDamage>();
  const slain = new Map<MonsterId, MonsterSlayings>();
  for (const entry of entries) {
    healing += Math.max(0, entry.health);
    if (entry.kind === "word-save") {
      wordSaves += 1;
    }
    if (entry.kind === "checking-off" || entry.kind === "word-save") {
      for (const {
        monster: { id, name },
        damage: dealt,
      } of entry.hits) {
        const amount = (damage.get(id)?.amount ?? 0) + dealt;
        damage.set(id, { monster: { id, name }, amount });
      }
    } else if (entry.kind === "slaying") {
      const { id, name } = entry.monster;
      const count = (slain.get(id)?.count ?? 0) + 1;
      slain.set(id, { monster: { id, name }, count });
    }
  }
  return {
    wordSaves,
    healing,
    damage: [...damage.values()],
    slain: [...slain.values()],
  };
}

function replayActivity(
  facts: ActivityFacts,
  counts: EventCounts,
): ActivityReplay {
  const { now, timeZone } = facts;
  const today = localDate(now, timeZone);
  const entries: ActivityEntry[] = [];
  const player: Player = {
    timeZone,
    today,
    entries,
    engaged: new Set(),
    health: MAX_HEALTH,
  };
  const battles = facts.fights.map((fight) => newBattle(fight));
  const words = wordsByDay(facts.words, timeZone);
  replayTimeline(player, battles, facts, words);

  const inProgress = battles
    .filter((battle) => player.engaged.has(battle))
    .map((battle) => fightInProgress(battle, words.get(today) ?? 0));
  const slayings = entries.flatMap((entry) => {
    if (entry.kind === "slaying") {
      return [entry];
    }
    return [];
  });
  const experience = experienceOf(
    { ...counts, slaying: slayings.length },
    slayings.reduce((sum, entry) => sum + entry.experience, 0),
  );
  return {
    activity: {
      health: player.health,
      experience,
      bestiary: bestiaryOf(slayings, experience.circle, timeZone),
      fight: inProgress.at(-1),
      fightResult: player.latest?.result,
      atStake: inProgress.flatMap((fight) => atStakeTonight(fight, facts)),
      badlandsFightWork: badlandsFightWorkOf(facts),
      feedback: {
        experience: experience.experience,
        checkOffs: experience.counts["checking-off"],
        ...workTotals(entries),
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
