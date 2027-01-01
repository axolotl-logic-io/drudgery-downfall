import type { Monster } from "@/domain/features/fights/monsters.ts";
import type {
  ActivityFacts,
  EssayWords,
  MissedDamage,
  NightlyAttack,
  WatchedTask,
} from "@/domain/features/health/health.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { shortfallDamage } from "@/rules/features/fights/monsters.ts";
import { possibleDays } from "@/rules/features/schedules/schedule.ts";
import { addPeriods, latestDate, periodOf } from "@/rules/features/streaks/streaks.ts";
import { msUntilInactive } from "@/rules/shared/inactivity.ts";
import { FIGHT_RESTING_DAYS } from "@/shared/constants/fights.ts";
import { addDays, laterDate, localDate, startOfDate } from "@/shared/local-date.ts";

/** One person's time in a correspondence fight. */
interface Siege {
  readonly skirmishId: SkirmishId;
  readonly monster: Monster;
  readonly startedAt: Date;
  readonly until: Date;
}

function activeTasks(tasks: readonly WatchedTask[]): readonly WatchedTask[] {
  return tasks.filter(({ active }) => active);
}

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

/**
 * How many times the task had to be done from a day until its period's end. An
 * aim for a week or month can't ask for more days than were left.
 */
function timesNeeded(
  { days, aimTimes }: WatchedTask,
  cadence: Cadence,
  first: LocalDate,
  next: LocalDate,
): number {
  const left = possibleDays(days, first, next);
  if (cadence === "daily") {
    return left > 0 ? aimTimes : 0;
  }
  return Math.min(aimTimes, left);
}

function missedPeriodEnds(
  task: WatchedTask,
  cadence: Cadence,
  since: Date,
  until: Date,
): readonly Date[] {
  const { timeZone, createdAt, recurringSince, scheduledSince } = task;
  const watchedFrom = new Date(Math.max(task.watchedFrom.getTime(), since.getTime()));
  const times = new Map<LocalDate, number>();
  for (const day of task.checkOffDays) {
    const period = periodOf(day, cadence);
    times.set(period, (times.get(period) ?? 0) + 1);
  }
  const begun = latestDate([createdAt, recurringSince, scheduledSince], timeZone);
  const watched = localDate(watchedFrom, timeZone);
  const current = periodOf(localDate(until, timeZone), cadence);
  const ends: Date[] = [];
  let period = periodOf(laterDate(begun, watched), cadence);
  while (period < current) {
    const next = addPeriods(period, cadence, 1);
    const end = startOfDate(next, timeZone);
    const needed = timesNeeded(task, cadence, laterDate(begun, period), next);
    if ((times.get(period) ?? 0) < needed && end > watchedFrom) {
      ends.push(end);
    }
    period = next;
  }
  return ends;
}

function missedDamage(
  { skirmishId, monster: { missedRecurring }, startedAt, until }: Siege,
  tasks: readonly WatchedTask[],
): readonly MissedDamage[] {
  if (missedRecurring <= 0) {
    return [];
  }
  const ends = activeTasks(tasks).flatMap((task) => {
    if (task.cadence === undefined) {
      return [];
    }
    return missedPeriodEnds(task, task.cadence, startedAt, until);
  });
  const missed = Map.groupBy(ends, (end) => end.getTime());
  return [...missed].map(([time, { length }]) => ({
    kind: "missing",
    at: new Date(time),
    skirmishId,
    health: -missedRecurring * length,
    experience: 0,
  }));
}

function nightlyAttacks(
  { skirmishId, monster }: Siege,
  at: Date,
  words: number,
): readonly NightlyAttack[] {
  const attack = { at, skirmishId, monster, experience: 0 };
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

/** The monster leaves someone alone after days without any activity. */
function activityBefore(
  { startedAt }: Siege,
  { events, words }: ActivityFacts,
): (at: Date) => Date {
  const active = [...events.map(({ recordedAt }) => recordedAt), ...words.map(({ at }) => at)]
    .filter((at) => at > startedAt)
    .toSorted((a, b) => a.getTime() - b.getTime());
  return (at) => active.findLast((moment) => moment <= at) ?? startedAt;
}

function midnightDamage(
  siege: Siege,
  facts: ActivityFacts,
  words: ReadonlyMap<LocalDate, number>,
): readonly (MissedDamage | NightlyAttack)[] {
  const { timeZone, tasks } = facts;
  const { startedAt, until } = siege;
  const damage: (MissedDamage | NightlyAttack)[] = [...missedDamage(siege, tasks)];
  const last = localDate(until, timeZone);
  let day = localDate(startedAt, timeZone);
  while (day < last) {
    const next = addDays(day, 1);
    const midnight = startOfDate(next, timeZone);
    damage.push(...nightlyAttacks(siege, midnight, words.get(day) ?? 0));
    day = next;
  }
  const lastActive = activityBefore(siege, facts);
  return damage.filter(({ at }) => msUntilInactive(lastActive(at), at, FIGHT_RESTING_DAYS) > 0);
}

export { activeTasks, midnightDamage, wordsByDay };
