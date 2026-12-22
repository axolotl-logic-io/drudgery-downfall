// Replays health and fights from their facts.
// Missed periods replay at their original times. A late
// check-off counts inside its period, with healing at the time it was made.

import { EVENT_KIND_WEIGHTS, WORDS_PER_EXPERIENCE } from "@/data/experience.ts";
import { HEALING, MAX_HEALTH } from "@/data/health.ts";
import type { EventCounts } from "@/domain/experience/experience.ts";
import type {
  Fight,
  Fighter,
  FighterId,
  FightId,
  FightInProgress,
  FightOutcome,
  GrimoireRef,
  MissedPeriods,
} from "@/domain/fights/fight.ts";
import type { DamageKinds, Monster } from "@/domain/fights/monsters.ts";
import type {
  Activity,
  ActivityEntry,
  ActivityFacts,
  ActivityReplay,
  AtStake,
  AtStakeTask,
  EssayWords,
  FightResult,
  Hit,
  MissedStake,
  NightlyAttack,
  RecordedEvent,
  ReplayedResult,
  WatchedTask,
} from "@/domain/health/health.ts";
import type { GrimoireId } from "@/domain/ids.ts";
import type { Cadence, LocalDate } from "@/domain/streaks/streaks.ts";
import { experienceOf } from "@/shared/rules/experience/experience.ts";
import { bestiaryOf } from "@/shared/rules/fights/bestiary.ts";
import {
  damageMultipliers,
  shortfallDamage,
} from "@/shared/rules/fights/monsters.ts";
import {
  addDays,
  addPeriods,
  localDate,
  periodOf,
  startOfDate,
} from "@/shared/rules/streaks/streaks.ts";

function clampHealth(health: number): number {
  return Math.min(MAX_HEALTH, Math.max(0, health));
}

// When an event counts toward a fight. A check-off made after its period
// ended counts at the last moment of that period, just before the
// midnight that ended it.
// Every other event counts when it was made.
function countedAt(event: RecordedEvent): Date {
  const { cadence, timeZone } = event;
  if (event.event !== "checking-off" || cadence === undefined) {
    return event.recordedAt;
  }
  const period = periodOf(localDate(event.gainedAt, timeZone), cadence);
  const end = startOfDate(addPeriods(period, cadence, 1), timeZone);
  const last = new Date(end.getTime() - 1);
  if (event.recordedAt < end) {
    return event.recordedAt;
  }
  return last;
}

// The periods a task missed that damage the user: each period, from the
// one it was added in to the one before its current period, that ended
// after watchedFrom with no check-off for it, whenever made. Each comes as
// the moment it ended.
function missedPeriodEnds(
  task: WatchedTask,
  cadence: Cadence,
  since: Date,
  now: Date,
): readonly Date[] {
  const { timeZone, recurringSince } = task;
  const checkedPeriods = new Set([
    ...task.checkOffs.map((each) =>
      periodOf(localDate(each, timeZone), cadence),
    ),
    ...(task.movedCheckOffDays ?? []).map((day) => periodOf(day, cadence)),
  ]);
  const added = periodOf(localDate(task.createdAt, timeZone), cadence);
  let { watchedFrom } = task;
  if (since > watchedFrom) {
    watchedFrom = since;
  }
  if (recurringSince !== undefined && recurringSince > watchedFrom) {
    watchedFrom = recurringSince;
  }
  const watched = periodOf(localDate(watchedFrom, timeZone), cadence);
  const current = periodOf(localDate(now, timeZone), cadence);
  const ends: Date[] = [];
  let period = added;
  if (watched > period) {
    period = watched;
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

function missedPeriods(
  tasks: readonly WatchedTask[],
  since: Date,
  now: Date,
): readonly MissedPeriods[] {
  const counts = new Map<number, number>();
  for (const task of tasks) {
    if (task.cadence !== undefined) {
      for (const end of missedPeriodEnds(task, task.cadence, since, now)) {
        const time = end.getTime();
        counts.set(time, (counts.get(time) ?? 0) + 1);
      }
    }
  }
  return [...counts].map(([time, count]) => ({ at: new Date(time), count }));
}

function fightEntry(
  kind: "fight-started" | FightOutcome,
  at: Date,
  fight: Fight,
): ActivityEntry {
  let experience = 0;
  if (kind === "slaying") {
    experience = fight.monster.hitPoints;
  }
  return {
    kind,
    at,
    monster: fight.monster,
    fightId: fight.id,
    health: 0,
    experience,
  };
}

interface Player {
  readonly facts: ActivityFacts;
  readonly watched: ReadonlyMap<string, WatchedTask>;
  readonly entries: ActivityEntry[];
  // The battles the player is fighting in now, each with their part in it.
  readonly engaged: Map<Battle, Participation>;
  readonly wordsByDay: ReadonlyMap<LocalDate, readonly EssayWords[]>;
  health: number;
}

interface Participation {
  readonly player: Player;
  readonly fighter: Fighter;
  readonly fight: Fight;
  checkOffs: number;
  healing: number;
  defeatedAt?: Date;
}

interface Battle {
  readonly participants: Participation[];
  readonly active: Map<Player, Participation>;
  damage: number;
  outcome?: FightOutcome;
  endedAt?: Date;
}

type PendingEntry =
  | {
      readonly kind: "event";
      readonly at: Date;
      readonly counted: Date;
      readonly player: Player;
      readonly event: RecordedEvent;
    }
  | {
      readonly kind: "words";
      readonly at: Date;
      readonly player: Player;
      readonly change: EssayWords;
      readonly experience: number;
    }
  | {
      readonly kind: "nightly";
      readonly at: Date;
      readonly player: Player;
      readonly battle: Battle;
      readonly entry: NightlyAttack;
    }
  | {
      readonly kind: "missed";
      readonly at: Date;
      readonly player: Player;
      readonly battle: Battle;
      readonly missed: MissedPeriods;
    }
  | {
      readonly kind: "fixed";
      readonly at: Date;
      readonly player: Player;
      readonly entry: ActivityEntry;
    }
  | {
      readonly kind: "join";
      readonly at: Date;
      readonly participant: Participation;
      readonly battle: Battle;
    }
  | {
      readonly kind: "leave";
      readonly at: Date;
      readonly participant: Participation;
      readonly battle: Battle;
    }
  | {
      readonly kind: "end-fight";
      readonly at: Date;
      readonly battle: Battle;
    };

const MIDNIGHT = 0;
const ENDING = 1;
const JOINING = 2;
const CHECKING = 3;

function priority(
  entry: PendingEntry,
): typeof MIDNIGHT | typeof ENDING | typeof JOINING | typeof CHECKING {
  if (entry.kind === "missed" || entry.kind === "nightly") {
    return MIDNIGHT;
  }
  if (entry.kind === "end-fight") {
    return ENDING;
  }
  if (
    entry.kind === "event" ||
    entry.kind === "words" ||
    entry.kind === "fixed"
  ) {
    return CHECKING;
  }
  return JOINING;
}

function isToday({ facts }: Player, at: Date): boolean {
  return localDate(at, facts.timeZone) === localDate(facts.now, facts.timeZone);
}

function place(player: Player, entry: ActivityEntry): void {
  const health = clampHealth(player.health + entry.health);
  if (entry.kind === "healing" && health === player.health) {
    return;
  }
  if (entry.health > 0) {
    const gained = health - player.health;
    if (
      gained > 0 &&
      (entry.kind === "checking-off" || entry.kind === "healing") &&
      isToday(player, entry.at)
    ) {
      for (const participant of player.engaged.values()) {
        participant.healing += gained;
      }
    }
    player.entries.push({ ...entry, health: gained });
  } else {
    player.entries.push(entry);
  }
  player.health = health;
}

function leaveBattle(
  battle: Battle,
  participant: Participation,
  {
    at,
    outcome,
  }: {
    readonly at: Date;
    readonly outcome: FightOutcome | null;
  },
): void {
  const { player, fight } = participant;
  battle.active.delete(player);
  player.engaged.delete(battle);
  if (outcome === "defeated") {
    participant.defeatedAt = at;
  }
  if (outcome !== null) {
    place(player, fightEntry(outcome, at, fight));
  }
}

function endBattle(battle: Battle, outcome: FightOutcome, at: Date): void {
  battle.outcome = outcome;
  battle.endedAt = at;
  for (const participant of battle.active.values()) {
    leaveBattle(battle, participant, { outcome, at });
  }
}

function finishIfEmpty(battle: Battle, at: Date): void {
  if (battle.active.size === 0) {
    let outcome: FightOutcome = "fled";
    if (
      battle.participants.some(({ defeatedAt }) => defeatedAt !== undefined)
    ) {
      outcome = "defeated";
    }
    endBattle(battle, outcome, at);
  }
}

function defeat(player: Player, at: Date): void {
  if (player.health > 0) {
    return;
  }
  for (const [battle, participant] of player.engaged) {
    leaveBattle(battle, participant, { outcome: "defeated", at });
    finishIfEmpty(battle, at);
  }
}

// Damage is counted in half-word units so repeated fractional hits add exactly.
const DAMAGE_PER_POINT: number = WORDS_PER_EXPERIENCE * 2;

function hitBattle(
  battle: Battle,
  fight: Fight,
  damage: number,
  hits: Hit[],
): "slain" | "standing" {
  battle.damage += damage;
  hits.push({
    monster: fight.monster,
    damage: damage / DAMAGE_PER_POINT,
  });
  if (battle.damage >= fight.monster.hitPoints * DAMAGE_PER_POINT) {
    return "slain";
  }
  return "standing";
}

function canCheckOffHit(
  { fighter }: Participation,
  event: RecordedEvent,
  counted: Date,
  task: WatchedTask | undefined,
): boolean {
  if (counted <= fighter.joinedAt) {
    return false;
  }
  if (task !== undefined) {
    return (
      task.active !== false &&
      counted >= task.createdAt &&
      counted >= task.watchedFrom &&
      (event.cadence === undefined ||
        task.recurringSince === undefined ||
        counted >= task.recurringSince)
    );
  }
  return event.quest !== undefined;
}

function checkOffDamage(
  monster: Monster,
  cadence: Cadence | undefined,
): number {
  const { recurring, oneOff } = damageMultipliers(monster);
  if (cadence === undefined) {
    return oneOff * DAMAGE_PER_POINT;
  }
  return recurring * DAMAGE_PER_POINT;
}

// Only words saved after the fighter joined, in an active grimoire, hit.
function wordDamage(
  { fight, fighter }: Participation,
  change: EssayWords,
): number {
  if (change.at <= fighter.joinedAt || !change.active) {
    return 0;
  }
  return change.words * 2 * damageMultipliers(fight.monster).words;
}

function replayEvent({
  at,
  counted,
  player,
  event,
}: Extract<PendingEntry, { kind: "event" }>): void {
  const hits: Hit[] = [];
  const slaying: Battle[] = [];
  const task = player.watched.get(event.taskKey);
  for (const [battle, participant] of player.engaged) {
    if (!canCheckOffHit(participant, event, counted, task)) {
      continue;
    }
    if (isToday(player, at)) {
      participant.checkOffs += 1;
    }
    const { fight } = participant;
    const damage = checkOffDamage(fight.monster, event.cadence);
    if (damage > 0 && hitBattle(battle, fight, damage, hits) === "slain") {
      slaying.push(battle);
    }
  }
  let health = 0;
  if (event.cadence !== undefined && at >= event.recordedAt) {
    health = HEALING;
  }
  place(player, {
    kind: "checking-off",
    at,
    health,
    experience: EVENT_KIND_WEIGHTS["checking-off"],
    hits,
  });
  for (const battle of slaying) {
    endBattle(battle, "slaying", at);
  }
}

function replayWords({
  player,
  change,
  experience,
  at,
}: Extract<PendingEntry, { kind: "words" }>): void {
  const hits: Hit[] = [];
  const slaying: Battle[] = [];
  for (const [battle, participant] of player.engaged) {
    const damage = wordDamage(participant, change);
    if (
      damage > 0 &&
      hitBattle(battle, participant.fight, damage, hits) === "slain"
    ) {
      slaying.push(battle);
    }
  }
  if (experience > 0 || hits.length > 0) {
    place(player, {
      kind: "word-save",
      at,
      experience,
      health: 0,
      hits,
    });
  }
  for (const battle of slaying) {
    endBattle(battle, "slaying", at);
  }
}

function wordsOn(player: Player, day: LocalDate): number {
  return (player.wordsByDay.get(day) ?? []).reduce((total, change) => {
    if (change.active) {
      return total + change.words;
    }
    return total;
  }, 0);
}

function nightlyAttacks(
  fight: Pick<Fight, "id" | "monster">,
  at: Date,
  words: number,
): readonly NightlyAttack[] {
  const { id: fightId, monster } = fight;
  const attacks: NightlyAttack[] = [];
  if (monster.bite > 0) {
    attacks.push({
      kind: "bite",
      at,
      fightId,
      monster,
      health: -monster.bite,
      experience: 0,
    });
  }
  if (monster.wordShortfall !== undefined) {
    const damage = shortfallDamage(monster.wordShortfall, words);
    if (damage > 0) {
      attacks.push({
        kind: "word-shortfall",
        at,
        fightId,
        monster,
        words,
        goal: monster.wordShortfall.goal,
        health: -damage,
        experience: 0,
      });
    }
  }
  return attacks;
}

interface Night {
  readonly day: LocalDate;
  readonly midnight: Date;
}

// The nights from one moment to another: each day that ended between them,
// and the midnight that ended it.
function nightsBetween(
  from: Date,
  until: Date,
  timeZone: string,
): readonly Night[] {
  const nights: Night[] = [];
  const last = localDate(until, timeZone);
  let day = localDate(from, timeZone);
  while (day < last) {
    const next = addDays(day, 1);
    nights.push({ day, midnight: startOfDate(next, timeZone) });
    day = next;
  }
  return nights;
}

function activeTasks({ tasks }: ActivityFacts): readonly WatchedTask[] {
  return tasks.filter((task) => task.active !== false);
}

// When a fighter's part in a fight stopped, or now while it goes on.
function foughtUntil(fight: Fight, { leftAt }: Fighter, now: Date): Date {
  return new Date(
    Math.min(
      now.getTime(),
      fight.fledAt?.getTime() ?? Number.POSITIVE_INFINITY,
      fight.closedAt?.getTime() ?? Number.POSITIVE_INFINITY,
      leftAt?.getTime() ?? Number.POSITIVE_INFINITY,
    ),
  );
}

function addMissedPeriods(
  pending: PendingEntry[],
  battle: Battle,
  { player, fight, fighter }: Participation,
): void {
  if (fight.monster.missedRecurring <= 0) {
    return;
  }
  const { facts } = player;
  const periods = missedPeriods(
    activeTasks(facts),
    fighter.joinedAt,
    foughtUntil(fight, fighter, facts.now),
  );
  for (const missed of periods) {
    pending.push({ kind: "missed", at: missed.at, player, battle, missed });
  }
}

function addNightlyAttacks(
  pending: PendingEntry[],
  battle: Battle,
  { player, fight, fighter }: Participation,
): void {
  const { bite, wordShortfall } = fight.monster;
  if (bite <= 0 && wordShortfall === undefined) {
    return;
  }
  const { now, timeZone } = player.facts;
  const nights = nightsBetween(
    fighter.joinedAt,
    foughtUntil(fight, fighter, now),
    timeZone,
  );
  for (const { day, midnight } of nights) {
    const attacks = nightlyAttacks(fight, midnight, wordsOn(player, day));
    for (const entry of attacks) {
      pending.push({ kind: "nightly", at: midnight, player, battle, entry });
    }
  }
}

// Whether a fighter joined by now, and before the fight was fled.
function hasJoined(fight: Fight, { joinedAt }: Fighter, now: Date): boolean {
  return joinedAt <= now && (fight.fledAt === null || joinedAt < fight.fledAt);
}

function addParticipant(
  pending: PendingEntry[],
  battle: Battle,
  participant: Participation,
): void {
  const { player, fighter } = participant;
  const { joinedAt, reason, leftAt } = fighter;
  battle.participants.push(participant);
  pending.push({ kind: "join", at: joinedAt, participant, battle });
  if (leftAt !== null && leftAt <= player.facts.now && reason !== "closed") {
    pending.push({ kind: "leave", at: leftAt, participant, battle });
  }
  addMissedPeriods(pending, battle, participant);
  addNightlyAttacks(pending, battle, participant);
}

function addFight(
  pending: PendingEntry[],
  battles: Map<FightId, Battle>,
  player: Player,
  fight: Fight,
): void {
  const { now } = player.facts;
  let battle = battles.get(fight.id);
  if (battle === undefined) {
    battle = { participants: [], active: new Map(), damage: 0 };
    battles.set(fight.id, battle);
    const closed = fight.fledAt ?? fight.closedAt;
    if (closed !== undefined && closed <= now) {
      pending.push({
        kind: "end-fight",
        at: closed,
        battle,
      });
    }
  }
  for (const fighter of fight.fighters) {
    if (hasJoined(fight, fighter, now)) {
      addParticipant(pending, battle, {
        player,
        fight,
        fighter,
        checkOffs: 0,
        healing: 0,
      });
    }
  }
}

function replayDeparture({
  at,
  battle,
  participant,
}: Extract<PendingEntry, { kind: "leave" }>): void {
  const { player, fighter } = participant;
  if (battle.active.get(player) !== participant) {
    return;
  }
  let outcome: FightOutcome | null = null;
  if (fighter.reason === "fled") {
    outcome = "fled";
  }
  leaveBattle(battle, participant, {
    outcome,
    at,
  });
  finishIfEmpty(battle, at);
}

function byTime(a: PendingEntry, b: PendingEntry): number {
  const order = a.at.getTime() - b.at.getTime() || priority(a) - priority(b);
  if (order === 0 && a.kind === "join" && b.kind === "leave") {
    return -1;
  }
  if (order === 0 && a.kind === "leave" && b.kind === "join") {
    return 1;
  }
  if (order === 0 && a.kind === "event" && b.kind === "event") {
    return a.event.id.localeCompare(b.event.id);
  }
  return order;
}

// Whether nothing after item happens at the same moment in the same phase
// or an earlier one. A phase is a priority.
function isPhaseOver(
  item: PendingEntry,
  next: PendingEntry | undefined,
  phase: number,
): boolean {
  return next?.at.getTime() !== item.at.getTime() || priority(next) > phase;
}

// Everyone without health left loses their fights, once all that happened
// to them at that moment has counted.
function defeatWorn(players: Set<Player>, at: Date): void {
  for (const player of players) {
    defeat(player, at);
  }
  players.clear();
}

function replayTimeline(pending: PendingEntry[]): void {
  const ordered = pending.sort(byTime);
  const hitAtMidnight = new Set<Player>();
  const joining = new Set<Player>();
  for (const [index, item] of ordered.entries()) {
    if (item.kind === "end-fight") {
      if (item.battle.outcome === undefined) {
        endBattle(item.battle, "fled", item.at);
      }
    } else if (item.kind === "leave") {
      replayDeparture(item);
    } else if (item.kind === "join") {
      const { participant, battle } = item;
      const { player } = participant;
      if (battle.outcome === undefined) {
        battle.active.set(player, participant);
        player.engaged.set(battle, participant);
        joining.add(player);
        place(player, fightEntry("fight-started", item.at, participant.fight));
      }
    } else if (item.kind === "event") {
      replayEvent(item);
    } else if (item.kind === "words") {
      replayWords(item);
    } else if (item.kind === "fixed") {
      place(item.player, item.entry);
    } else {
      const participant = item.battle.active.get(item.player);
      if (participant !== undefined) {
        if (item.kind === "missed") {
          place(item.player, {
            kind: "missing",
            at: item.at,
            fightId: participant.fight.id,
            health:
              -participant.fight.monster.missedRecurring * item.missed.count,
            experience: 0,
          });
        } else {
          place(item.player, item.entry);
        }
        hitAtMidnight.add(item.player);
      }
    }
    const next = ordered[index + 1];
    if (isPhaseOver(item, next, MIDNIGHT)) {
      defeatWorn(hitAtMidnight, item.at);
    }
    if (isPhaseOver(item, next, JOINING)) {
      defeatWorn(joining, item.at);
    }
  }
}

function writingKey(essay: string, at: Date): string {
  return `${essay} ${at.getTime()}`;
}

function addWritingExperience(
  event: RecordedEvent,
  writing: Map<string, number>,
): void {
  if (event.source !== undefined) {
    const [essay = ""] = event.source.split(":");
    const key = writingKey(essay, event.recordedAt);
    const experience = writing.get(key);
    if (experience !== undefined) {
      writing.set(key, experience + EVENT_KIND_WEIGHTS.writing);
    }
  }
}

function addHealing(pending: PendingEntry[], player: Player, at: Date): void {
  const entry: ActivityEntry = {
    kind: "healing",
    at,
    health: HEALING,
    experience: 0,
  };
  pending.push({ kind: "fixed", player, at: entry.at, entry });
}

// A check-off, and its healing apart when it was made after its period ended.
function addCheckOff(
  pending: PendingEntry[],
  player: Player,
  event: RecordedEvent,
): void {
  const counted = countedAt(event);
  let at = counted;
  if (counted < player.facts.since) {
    at = event.recordedAt;
  }
  pending.push({ kind: "event", player, event, at, counted });
  if (event.cadence !== undefined && at < event.recordedAt) {
    addHealing(pending, player, event.recordedAt);
  }
}

// A save of an essay's words, with the experience of the writing it earned.
// Saves of one essay at one moment share it, so the first takes it.
function addWordSave(
  pending: PendingEntry[],
  player: Player,
  change: EssayWords,
  writing: Map<string, number>,
): void {
  const key = writingKey(change.essay, change.at);
  const experience = writing.get(key) ?? 0;
  writing.delete(key);
  pending.push({ kind: "words", at: change.at, player, change, experience });
}

function addEvents(pending: PendingEntry[], player: Player): void {
  const { since, now, events, receivedHealing = [], words = [] } = player.facts;
  function isSinceHealthBegan(moment: Date): boolean {
    return moment >= since && moment <= now;
  }
  for (const { recordedAt } of receivedHealing) {
    if (isSinceHealthBegan(recordedAt)) {
      addHealing(pending, player, recordedAt);
    }
  }
  const writing = new Map<string, number>();
  for (const change of words) {
    writing.set(writingKey(change.essay, change.at), 0);
  }
  for (const event of events) {
    if (!isSinceHealthBegan(event.recordedAt)) {
      continue;
    }
    if (event.event === "writing") {
      addWritingExperience(event, writing);
    } else if (event.event === "checking-off") {
      addCheckOff(pending, player, event);
    }
  }
  for (const change of words) {
    if (isSinceHealthBegan(change.at)) {
      addWordSave(pending, player, change, writing);
    }
  }
}

function replayActivity(
  facts: ActivityFacts,
  counts: EventCounts,
): ActivityReplay {
  const pending: PendingEntry[] = [];
  const battles = new Map<FightId, Battle>();
  const player: Player = {
    facts,
    entries: [],
    watched: new Map(facts.tasks.map((task) => [task.key, task])),
    wordsByDay: Map.groupBy(facts.words ?? [], ({ at }) =>
      localDate(at, facts.timeZone),
    ),
    engaged: new Map(),
    health: MAX_HEALTH,
  };
  addEvents(pending, player);
  for (const fight of facts.fights) {
    addFight(pending, battles, player, fight);
  }
  replayTimeline(pending);
  const results = new Map<FightId, ReplayedResult>();
  const defeats = new Map<FighterId, Date>();
  for (const [id, battle] of battles) {
    for (const { fighter, defeatedAt } of battle.participants) {
      if (defeatedAt !== undefined) {
        defeats.set(fighter.id, defeatedAt);
      }
    }
    const { outcome, endedAt } = battle;
    if (outcome !== undefined && endedAt !== undefined) {
      results.set(id, { outcome, endedAt });
    }
  }
  return {
    activity: activityOf(player, battles, counts),
    defeats,
    results,
  };
}

// Whether a task is not checked off and its current period ends at its
// quest's next midnight.
function isDueTonight(task: WatchedTask, now: Date): boolean {
  if (task.cadence === undefined || task.done) {
    return false;
  }
  const today = localDate(now, task.timeZone);
  return addPeriods(today, task.cadence, 1) === addDays(today, 1);
}

// The damage due at the coming midnight, by quest.
function atStakeTonight(
  tasks: readonly WatchedTask[],
  now: Date,
  fight: FightInProgress,
): readonly MissedStake[] {
  if (fight.monster.missedRecurring === 0) {
    return [];
  }
  const { monster } = fight;
  const grouped = new Map<
    GrimoireId,
    { quest: GrimoireRef; tasks: AtStakeTask[] }
  >();
  const dueTonight = tasks.filter((task) => isDueTonight(task, now));
  for (const task of dueTonight) {
    const group = grouped.get(task.quest.id) ?? {
      quest: task.quest,
      tasks: [],
    };
    group.tasks.push({ text: task.text, list: task.list });
    grouped.set(task.quest.id, group);
  }
  return [...grouped.values()].map(({ quest, tasks: due }) => ({
    quest,
    kind: "missing",
    fightId: fight.id,
    tasks: due,
    health: -monster.missedRecurring * due.length,
    monster,
  }));
}

interface FightEffects {
  outcome: FightOutcome | undefined;
  experience: number;
  health: number;
}

// Project the latest result from the reader's ordered fight entries, or
// undefined while that fight has no outcome for them, or without any fight.
function fightResultsOf(
  entries: readonly ActivityEntry[],
  fights: readonly Fight[],
): FightResult | undefined {
  const effects = new Map<FightId, FightEffects>();
  let latestFightId: FightId | undefined;
  for (const entry of entries) {
    if ("fightId" in entry) {
      if (entry.kind === "fight-started") {
        latestFightId = entry.fightId;
      } else {
        const { fightId, kind, experience, health } = entry;
        const current = effects.get(fightId) ?? {
          outcome: undefined,
          experience: 0,
          health: 0,
        };
        if (
          kind === "missing" ||
          kind === "bite" ||
          kind === "word-shortfall"
        ) {
          current.health += health;
        } else {
          current.outcome = kind;
          current.experience += experience;
        }
        effects.set(fightId, current);
      }
    }
  }

  if (latestFightId === undefined) {
    return undefined;
  }
  const fight = fights.find(({ id }) => id === latestFightId);
  const summary = effects.get(latestFightId);
  if (fight === undefined || summary?.outcome === undefined) {
    return undefined;
  }
  return {
    fightId: fight.id,
    monster: fight.monster,
    outcome: summary.outcome,
    experience: summary.experience,
    health: summary.health,
  };
}

// The fights the player is still in. Nobody is active in a battle that ended.
function fightsInProgress(
  player: Player,
  battles: ReadonlyMap<FightId, Battle>,
  wordsToday: number,
): readonly FightInProgress[] {
  return player.facts.fights.flatMap(({ id, monster }) => {
    const battle = battles.get(id);
    const participant = battle?.active.get(player);
    if (battle === undefined || participant === undefined) {
      return [];
    }
    return [
      {
        id,
        monster,
        hitPointsLeft:
          (monster.hitPoints * DAMAGE_PER_POINT - battle.damage) /
          DAMAGE_PER_POINT,
        wordsToday,
        checkOffsToday: participant.checkOffs,
        healingToday: participant.healing,
      },
    ];
  });
}

// The user's work that can hit a monster in the Badlands.
function badlandsFightWorkOf(facts: ActivityFacts): DamageKinds {
  const { essays = [] } = facts;
  const tasks = activeTasks(facts);
  return {
    recurring: tasks.filter(({ cadence }) => cadence !== undefined).length,
    oneOff: tasks.filter(({ cadence, done }) => cadence === undefined && !done)
      .length,
    words: essays.filter(({ active }) => active).length,
  };
}

function activityOf(
  player: Player,
  battles: ReadonlyMap<FightId, Battle>,
  counts: EventCounts,
): Activity {
  const { facts, entries } = player;
  const { now, timeZone } = facts;
  const today = localDate(now, timeZone);
  const midnight = startOfDate(addDays(today, 1), timeZone);
  const tasks = activeTasks(facts);
  const inProgress = fightsInProgress(player, battles, wordsOn(player, today));
  const atStake = inProgress.flatMap((fight): readonly AtStake[] => [
    ...atStakeTonight(tasks, now, fight),
    ...nightlyAttacks(fight, midnight, fight.wordsToday),
  ]);
  const slayings = entries.flatMap((entry) => {
    if (entry.kind === "slaying") {
      return [entry];
    }
    return [];
  });
  const experienceNow = experienceOf(
    { ...counts, slaying: slayings.length },
    slayings.reduce((sum, entry) => sum + entry.experience, 0),
  );
  return {
    health: player.health,
    entries,
    atStake,
    experience: experienceNow,
    bestiary: bestiaryOf(slayings, experienceNow.circle, timeZone),
    fight: inProgress.at(-1),
    fightResult: fightResultsOf(entries, facts.fights),
    badlandsFightWork: badlandsFightWorkOf(facts),
  };
}

export { replayActivity };
