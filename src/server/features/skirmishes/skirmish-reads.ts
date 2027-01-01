import { eq } from "drizzle-orm";
import type { SkirmishCode, SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { battleLog } from "@/rules/features/skirmishes/battle-log.ts";
import { canReturn, damageOf, isPresent } from "@/rules/features/skirmishes/skirmish-state.ts";
import { readActivitiesNow } from "@/server/features/health/health-reads.ts";
import {
  readSkirmishRecord,
  type SkirmishRecord,
} from "@/server/features/skirmishes/skirmish-record.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { skirmishes } from "@/server/shared/db/tables/skirmishes.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import type {
  NamedFighter,
  SkirmishFighter,
  SkirmishInProgress,
  SkirmishView,
  SkirmishViewer,
} from "@/shared/features/skirmishes/skirmish-view.ts";

type People = ReadonlyMap<UserId, NamedFighter>;

/** Everyone under the name they joined with last. */
function peopleOf({ fighters }: SkirmishRecord): People {
  return new Map(fighters.map(({ id, userId, nickname }) => [userId, { id, nickname }]));
}

function staysOf({ fighters }: SkirmishRecord, user: UserId): SkirmishRecord["fighters"] {
  return fighters.filter(({ userId }) => userId === user);
}

function isFighter(record: SkirmishRecord, user: UserId): boolean {
  return isPresent(staysOf(record, user), record.state.result?.endedAt ?? record.now);
}

interface Combatant {
  readonly fighter: SkirmishFighter;
  readonly isFighting: boolean;
  readonly deaths: readonly Date[];
  readonly wounds: readonly { readonly at: Date; readonly damage: number }[];
}

async function readCombatants(
  record: SkirmishRecord,
  people: People,
): Promise<readonly Combatant[]> {
  const activities = await readActivitiesNow([...people.keys()]);
  const combatants = [...activities].flatMap(
    ([user, { health, skirmishDeaths, skirmishWounds }]): readonly Combatant[] => {
      const person = people.get(user);
      return person === undefined
        ? []
        : [
            {
              fighter: { ...person, health, isHost: user === record.hostId },
              isFighting: isFighter(record, user),
              deaths: skirmishDeaths.flatMap(({ skirmishId, at }) =>
                skirmishId === record.id ? [at] : [],
              ),
              wounds: skirmishWounds.filter(({ skirmishId }) => skirmishId === record.id),
            },
          ];
    },
  );
  return combatants.toSorted((a, b) => a.fighter.health - b.fighter.health);
}

function named({ id, nickname }: NamedFighter): NamedFighter {
  return { id, nickname };
}

function logOf(
  { facts, state, now, fighters, potions }: SkirmishRecord,
  people: People,
  combatants: readonly Combatant[],
): SkirmishView["log"] {
  const byPerson = <Hit extends { readonly userId: UserId }>(hit: Hit) => ({
    ...hit,
    by: people.get(hit.userId),
  });
  const { attack } = facts.monster;
  return battleLog({
    skirmish: { ...facts, hits: facts.hits.map(byPerson) },
    state: { ...state, lastHit: state.lastHit && byPerson(state.lastHit) },
    now,
    stays: fighters.flatMap(({ userId, joinedAt, leftAt }) => {
      const fighter = people.get(userId);
      return fighter === undefined ? [] : [{ fighter, joinedAt, leftAt }];
    }),
    potions: potions.flatMap(({ at, kind, by, on, restored }) => {
      const giver = by === null ? undefined : people.get(by);
      const target = on === null ? undefined : people.get(on);
      return kind === undefined || giver === undefined || target === undefined
        ? []
        : [{ at, potion: kind, by: giver, on: target, restored }];
    }),
    doomed: combatants
      .filter(({ isFighting, fighter: { health } }) => isFighting && health > 0 && health <= attack)
      .map(({ fighter }) => named(fighter)),
    diedAt: ({ at }) =>
      combatants
        .filter(({ deaths }) => deaths.some((death) => death.getTime() === at.getTime()))
        .map(({ fighter }) => named(fighter)),
    wounds: combatants.flatMap(({ fighter, wounds }) =>
      wounds.map(({ at, damage }) => ({ at, damage, fighter: named(fighter) })),
    ),
  });
}

async function viewOf(record: SkirmishRecord): Promise<SkirmishView> {
  const { code, hostId, isOpen, now, facts, state } = record;
  const { monster, timer, startedAt } = facts;
  const people = peopleOf(record);
  const combatants = await readCombatants(record, people);
  return {
    code,
    monster,
    schedule: timer && { ...timer, startMs: startedAt.getTime() },
    host: hostId === null ? undefined : people.get(hostId),
    isOpen,
    round: state.round,
    hitPointsLeft: state.hitPointsLeft,
    fighters: combatants.flatMap((each) => (each.isFighting ? [each.fighter] : [])),
    log: logOf(record, people, combatants),
    outcome: state.result?.outcome,
    lastHitBy: state.lastHit && people.get(state.lastHit.userId),
    readAt: now.getTime(),
  };
}

function standingOf(record: SkirmishRecord, user: UserId): SkirmishViewer["standing"] {
  const stays = staysOf(record, user);
  if (stays.some(({ isRemoved }) => isRemoved)) {
    return "removed";
  }
  if (isFighter(record, user)) {
    return "fighting";
  }
  return stays.some((stay) => canReturn(stay, record.state)) ? "fled" : "stranger";
}

function viewerOf(record: SkirmishRecord, user: UserId): SkirmishViewer {
  const { id, hostId, facts } = record;
  return {
    skirmish: id,
    standing: standingOf(record, user),
    fighter: peopleOf(record).get(user)?.id,
    isHost: hostId === user,
    damage: damageOf(facts.hits.filter(({ userId }) => userId === user)),
  };
}

/** Reads a skirmish for anyone who has its code, signed in or not. */
function readSkirmish(code: SkirmishCode): Promise<SkirmishView | undefined> {
  return withAppErrors("readSkirmish", async () => {
    const record = await readSkirmishRecord(getDb(), { code });
    return record && (await viewOf(record));
  });
}

interface OwnSkirmish {
  readonly view: SkirmishView;
  readonly viewer: SkirmishViewer;
}

/** Reads a skirmish with what it is to the user. */
function readSkirmishFor(user: UserId, code: SkirmishCode): Promise<OwnSkirmish | undefined> {
  return withAppErrors(
    "readSkirmishFor",
    async () => {
      const record = await readSkirmishRecord(getDb(), { code });
      return record && { view: await viewOf(record), viewer: viewerOf(record, user) };
    },
    user,
  );
}

function hasSkirmish(code: SkirmishCode): Promise<boolean> {
  return withAppErrors("hasSkirmish", async () => {
    const count = await getDb().$count(skirmishes, eq(skirmishes.code, code));
    return count > 0;
  });
}

/** Reads the fight that the user's activity says they are in. */
function readSkirmishInProgress(
  user: UserId,
  id: SkirmishId,
): Promise<SkirmishInProgress | undefined> {
  return withAppErrors(
    "readSkirmishInProgress",
    async () => {
      const record = await readSkirmishRecord(getDb(), { id }, { canBeLost: false });
      if (record === undefined || record.state.result !== undefined) {
        return undefined;
      }
      const { code, hostId, facts, state } = record;
      return {
        id,
        code,
        monster: facts.monster,
        mode: facts.timer === undefined ? "correspondence" : "live",
        hitPointsLeft: state.hitPointsLeft,
        isHost: hostId === user,
        fighterCount: [...peopleOf(record).keys()].filter((each) => isFighter(record, each)).length,
      };
    },
    user,
  );
}

export type { OwnSkirmish };
export { hasSkirmish, readSkirmish, readSkirmishFor, readSkirmishInProgress };
