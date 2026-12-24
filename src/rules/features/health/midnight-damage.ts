// The health a fight costs at midnight: recurring tasks not checked off in
// the periods that end then, and the monster's own attacks.

import type { Fight, FightInProgress } from "@/domain/features/fights/fight.ts";
import type {
  ActivityFacts,
  AtStake,
  AtStakeTask,
  EssayWords,
  MissedDamage,
  MissedStake,
  NightlyAttack,
  WatchedTask,
} from "@/domain/features/health/health.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { shortfallDamage } from "@/rules/features/fights/monsters.ts";
import { addPeriods, periodOf } from "@/rules/features/streaks/streaks.ts";
import { addDays, localDate, startOfDate } from "@/util/shared/local-date.ts";

function activeTasks(tasks: readonly WatchedTask[]): readonly WatchedTask[] {
  return tasks.filter(({ active }) => active);
}

// The words saved in active grimoires on each day.
function wordsByDay(
  words: readonly EssayWords[],
  timeZone: string,
): ReadonlyMap<LocalDate, number> {
  const totals = new Map<LocalDate, number>();
  for (const save of words) {
    if (!save.active) {
      continue;
    }
    const day = localDate(save.at, timeZone);
    totals.set(day, (totals.get(day) ?? 0) + save.words);
  }
  return totals;
}

// The periods a task missed that damage the user: each period, from the
// one it was added in to the one before its current period, that ended
// after watchedFrom with no check-off for it, whenever made. Each comes as
// the moment it ended.
function missedPeriodEnds(
  task: WatchedTask,
  cadence: Cadence,
  since: Date,
  until: Date,
): readonly Date[] {
  const { timeZone, recurringSince = since } = task;
  const watchedFrom = new Date(
    Math.max(
      task.watchedFrom.getTime(),
      since.getTime(),
      recurringSince.getTime(),
    ),
  );
  const checkedPeriods = new Set(
    task.checkOffDays.map((day) => periodOf(day, cadence)),
  );
  function periodAt(moment: Date): LocalDate {
    return periodOf(localDate(moment, timeZone), cadence);
  }
  const added = periodAt(task.createdAt);
  const current = periodAt(until);
  const ends: Date[] = [];
  let period = periodAt(watchedFrom);
  if (added > period) {
    period = added;
  }
  while (period < current) {
    const next = addPeriods(period, cadence, 1);
    const end = startOfDate(next, timeZone);
    if (!checkedPeriods.has(period) && end > watchedFrom) {
      ends.push(end);
    }
    period = next;
  }
  return ends;
}

// The damage of every period missed from since to until, together for the
// periods that ended at one moment.
function missedDamage(
  { id: fightId, monster: { missedRecurring } }: Fight,
  tasks: readonly WatchedTask[],
  since: Date,
  until: Date,
): readonly MissedDamage[] {
  if (missedRecurring <= 0) {
    return [];
  }
  const ends = activeTasks(tasks).flatMap((task) => {
    if (task.cadence === undefined) {
      return [];
    }
    return missedPeriodEnds(task, task.cadence, since, until);
  });
  const missed = Map.groupBy(ends, (end) => end.getTime());
  return [...missed].map(([time, { length }]) => ({
    kind: "missing",
    at: new Date(time),
    fightId,
    health: -missedRecurring * length,
    experience: 0,
  }));
}

function nightlyAttacks(
  { id: fightId, monster }: Pick<Fight, "id" | "monster">,
  at: Date,
  words: number,
): readonly NightlyAttack[] {
  const attack = { at, fightId, monster, experience: 0 };
  const attacks: NightlyAttack[] = [];
  if (monster.bite > 0) {
    attacks.push({ ...attack, kind: "bite", health: -monster.bite });
  }
  if (monster.wordShortfall !== undefined) {
    const damage = shortfallDamage(monster.wordShortfall, words);
    if (damage > 0) {
      attacks.push({
        ...attack,
        kind: "word-shortfall",
        words,
        goal: monster.wordShortfall.goal,
        health: -damage,
      });
    }
  }
  return attacks;
}

// All the damage a fight can do from its start until it ended or now. A
// fight already over by a midnight does none then.
function midnightDamage(
  fight: Fight,
  { now, timeZone, tasks }: ActivityFacts,
  words: ReadonlyMap<LocalDate, number>,
): readonly (MissedDamage | NightlyAttack)[] {
  const { startedAt, fledAt, closedAt } = fight;
  const until = new Date(
    Math.min(...[now, fledAt, closedAt].flatMap((end) => end?.getTime() ?? [])),
  );
  const damage: (MissedDamage | NightlyAttack)[] = [
    ...missedDamage(fight, tasks, startedAt, until),
  ];
  const last = localDate(until, timeZone);
  let day = localDate(startedAt, timeZone);
  while (day < last) {
    const next = addDays(day, 1);
    const midnight = startOfDate(next, timeZone);
    damage.push(...nightlyAttacks(fight, midnight, words.get(day) ?? 0));
    day = next;
  }
  return damage;
}

// Whether a task is not checked off and its current period ends at its
// grimoire's next midnight.
function isDueTonight(task: WatchedTask, now: Date): boolean {
  if (task.cadence === undefined || task.done) {
    return false;
  }
  const today = localDate(now, task.timeZone);
  return addPeriods(today, task.cadence, 1) === addDays(today, 1);
}

// The damage due at the coming midnight, by grimoire.
function missedStakes(
  { id: fightId, monster }: FightInProgress,
  tasks: readonly WatchedTask[],
  now: Date,
): readonly MissedStake[] {
  if (monster.missedRecurring === 0) {
    return [];
  }
  const due = activeTasks(tasks).filter((task) => isDueTonight(task, now));
  const grouped = new Map<
    GrimoireId,
    Pick<MissedStake, "grimoire"> & { readonly tasks: AtStakeTask[] }
  >();
  for (const { grimoire, text, passage } of due) {
    const group = grouped.get(grimoire.id) ?? { grimoire, tasks: [] };
    group.tasks.push({ text, passage });
    grouped.set(grimoire.id, group);
  }
  return [...grouped.values()].map((group) => ({
    ...group,
    kind: "missing",
    fightId,
    monster,
    health: -monster.missedRecurring * group.tasks.length,
  }));
}

function atStakeTonight(
  fight: FightInProgress,
  { now, timeZone, tasks }: ActivityFacts,
): readonly AtStake[] {
  const midnight = startOfDate(addDays(localDate(now, timeZone), 1), timeZone);
  return [
    ...missedStakes(fight, tasks, now),
    ...nightlyAttacks(fight, midnight, fight.wordsToday),
  ];
}

export { activeTasks, atStakeTonight, midnightDamage, wordsByDay };
