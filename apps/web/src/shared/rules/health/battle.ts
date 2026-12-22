// One player's fights as they replay: what their work does to a monster,
// what it does to their health, and how each fight ends.

import { EVENT_KIND_WEIGHTS, WORDS_PER_EXPERIENCE } from "@/data/experience.ts";
import { HEALING, MAX_HEALTH } from "@/data/health.ts";
import type {
  Fight,
  FightInProgress,
  FightOutcome,
} from "@/domain/fights/fight.ts";
import type { Monster } from "@/domain/fights/monsters.ts";
import type {
  ActivityEntry,
  EssayWords,
  FightResult,
  Hit,
  MissedDamage,
  NightlyAttack,
  RecordedEvent,
  ReplayedResult,
  WatchedTask,
} from "@/domain/health/health.ts";
import type { Cadence, LocalDate } from "@/domain/streaks/streaks.ts";
import { damageMultipliers } from "@/shared/rules/fights/monsters.ts";
import { localDate } from "@/shared/rules/streaks/streaks.ts";

// Damage is counted in half-word units so repeated fractional hits add exactly.
const DAMAGE_PER_POINT: number = WORDS_PER_EXPERIENCE * 2;

interface Battle {
  readonly fight: Fight;
  damage: number;
  // The health the monster's damage took, as a negative change.
  health: number;
  checkOffsToday: number;
  healingToday: number;
  // How the fight ended, and what to show for it if the player was in it then.
  ended?: ReplayedResult;
  result?: FightResult;
}

interface Player {
  readonly timeZone: string;
  readonly today: LocalDate;
  readonly entries: ActivityEntry[];
  // The battles the player is fighting in now, in the order they joined.
  readonly engaged: Set<Battle>;
  // The battle the player joined last.
  latest?: Battle;
  health: number;
}

type WorkEntry = Extract<
  ActivityEntry,
  { readonly kind: "checking-off" | "word-save" }
>;

function newBattle(fight: Fight): Battle {
  return {
    fight,
    damage: 0,
    health: 0,
    checkOffsToday: 0,
    healingToday: 0,
  };
}

function isToday({ today, timeZone }: Player, at: Date): boolean {
  return localDate(at, timeZone) === today;
}

function place(player: Player, entry: ActivityEntry): void {
  const health = Math.min(
    MAX_HEALTH,
    Math.max(0, player.health + entry.health),
  );
  const gained = health - player.health;
  player.health = health;
  if (entry.health <= 0) {
    player.entries.push(entry);
    return;
  }
  if (entry.kind === "healing" && gained === 0) {
    return;
  }
  player.entries.push({ ...entry, health: gained });
  if (isToday(player, entry.at)) {
    for (const battle of player.engaged) {
      battle.healingToday += gained;
    }
  }
}

function heal(player: Player, at: Date): void {
  place(player, { kind: "healing", at, health: HEALING, experience: 0 });
}

function joinBattle(player: Player, battle: Battle, at: Date): void {
  if (battle.ended !== undefined) {
    return;
  }
  const { id: fightId, monster } = battle.fight;
  player.engaged.add(battle);
  player.latest = battle;
  place(player, {
    kind: "fight-started",
    at,
    fightId,
    monster,
    health: 0,
    experience: 0,
  });
}

function endBattle(
  player: Player,
  battle: Battle,
  outcome: FightOutcome,
  at: Date,
): void {
  battle.ended = { outcome, endedAt: at };
  if (!player.engaged.delete(battle)) {
    return;
  }
  const { id: fightId, monster } = battle.fight;
  let experience = 0;
  if (outcome === "slaying") {
    experience = monster.hitPoints;
  }
  const ending = { fightId, monster, experience };
  place(player, { ...ending, kind: outcome, at, health: 0 });
  battle.result = { ...ending, outcome, health: battle.health };
}

// Only a flee has a result to show. A player who was removed just stops.
function leaveBattle(player: Player, battle: Battle, at: Date): void {
  if (!player.engaged.has(battle)) {
    return;
  }
  if (battle.fight.reason !== "fled") {
    player.engaged.delete(battle);
  }
  endBattle(player, battle, "fled", at);
}

function takeDamage(
  player: Player,
  battle: Battle,
  entry: MissedDamage | NightlyAttack,
): void {
  if (player.engaged.has(battle)) {
    battle.health += entry.health;
    place(player, entry);
  }
}

// Hits each battle for the damage given, then ends the ones it won. The
// work's own healing counts before a battle ends.
function replayWork(
  player: Player,
  work: Omit<WorkEntry, "hits">,
  battles: readonly Battle[],
  damageTo: (monster: Monster) => number,
): void {
  const hits: Hit[] = [];
  const slain: Battle[] = [];
  for (const battle of battles) {
    const { monster } = battle.fight;
    const damage = damageTo(monster);
    if (!(damage > 0)) {
      continue;
    }
    battle.damage += damage;
    hits.push({ monster, damage: damage / DAMAGE_PER_POINT });
    if (battle.damage >= monster.hitPoints * DAMAGE_PER_POINT) {
      slain.push(battle);
    }
  }
  if (work.kind === "checking-off" || work.experience > 0 || hits.length > 0) {
    place(player, { ...work, hits });
  }
  for (const battle of slain) {
    endBattle(player, battle, "slaying", work.at);
  }
}

function canCheckOffHit(
  { joinedAt }: Fight,
  event: RecordedEvent,
  counted: Date,
  task: WatchedTask | undefined,
): boolean {
  if (counted <= joinedAt) {
    return false;
  }
  if (task === undefined) {
    return event.open;
  }
  return (
    task.active &&
    counted >= task.createdAt &&
    counted >= task.watchedFrom &&
    (event.cadence === undefined ||
      task.recurringSince === undefined ||
      counted >= task.recurringSince)
  );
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

// Replays a check-off at the moment at. It reaches the fights it counted in,
// and heals now unless it was made later.
function replayCheckOff(
  player: Player,
  event: RecordedEvent,
  task: WatchedTask | undefined,
  { at, counted }: { readonly at: Date; readonly counted: Date },
): void {
  const reached = [...player.engaged].filter(({ fight }) =>
    canCheckOffHit(fight, event, counted, task),
  );
  if (isToday(player, at)) {
    for (const battle of reached) {
      battle.checkOffsToday += 1;
    }
  }
  let health = 0;
  if (event.cadence !== undefined && at >= event.recordedAt) {
    health = HEALING;
  }
  replayWork(
    player,
    {
      kind: "checking-off",
      at,
      health,
      experience: EVENT_KIND_WEIGHTS["checking-off"],
    },
    reached,
    (monster) => checkOffDamage(monster, event.cadence),
  );
}

// Only words saved after the player joined, in an active grimoire, hit.
function replayWords(
  player: Player,
  { at, words, active }: EssayWords,
  experience: number,
): void {
  replayWork(
    player,
    { kind: "word-save", at, health: 0, experience },
    [...player.engaged].filter(({ fight }) => active && at > fight.joinedAt),
    (monster) => words * 2 * damageMultipliers(monster).words,
  );
}

function fightInProgress(battle: Battle, wordsToday: number): FightInProgress {
  const { id, monster } = battle.fight;
  return {
    id,
    monster,
    hitPointsLeft:
      (monster.hitPoints * DAMAGE_PER_POINT - battle.damage) / DAMAGE_PER_POINT,
    wordsToday,
    checkOffsToday: battle.checkOffsToday,
    healingToday: battle.healingToday,
  };
}

export type { Battle, Player };
export {
  endBattle,
  fightInProgress,
  heal,
  joinBattle,
  leaveBattle,
  newBattle,
  replayCheckOff,
  replayWords,
  takeDamage,
};
