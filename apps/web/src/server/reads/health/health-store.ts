// Reads the facts for health, experience and fights.
import {
  and,
  asc,
  DrizzleQueryError,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import {
  EVENT_KIND,
  type Event,
  type EventCounts,
} from "@/domain/experience/experience.ts";
import type { GrimoireRef } from "@/domain/fights/fight.ts";
import {
  FIGHT_ID,
  FIGHTER_ID,
  type Fight,
  type FightId,
} from "@/domain/fights/fight.ts";
import type { MonsterId } from "@/domain/fights/monsters.ts";
import type {
  Activity,
  ActivityFacts,
  ActivityReplay,
  EssayWords,
  FightEssay,
  ReceivedHealing,
  RecordedEvent,
  WatchedTask,
} from "@/domain/health/health.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { PASSAGE_ID } from "@/domain/passages/passage.ts";
import type { Cadence } from "@/domain/streaks/streaks.ts";
import {
  type Database,
  getDb,
  type Transaction,
} from "@/server/infrastructure/db/client.ts";
import { databaseNow } from "@/server/infrastructure/db/database-clock.ts";
import {
  checkedOffAt,
  dateInTimeZone,
} from "@/server/infrastructure/db/grimoire-today.ts";
import {
  checkOffInGrimoireOpenTo,
  eventOwnedBy,
  grimoireOpenTo,
  taskOpenTo,
} from "@/server/infrastructure/db/owner-scope.ts";
import {
  expireReads,
  keepRead,
} from "@/server/infrastructure/db/read-cache.ts";
import { essayWordChanges } from "@/server/infrastructure/db/tables/essays.ts";
import {
  events,
  sharedHealing,
} from "@/server/infrastructure/db/tables/events.ts";
import {
  fighters,
  fightRecords,
} from "@/server/infrastructure/db/tables/fights.ts";
import { grimoireMembers } from "@/server/infrastructure/db/tables/grimoire-members.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/infrastructure/db/tables/passages.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";
import { canHit, monsterById } from "@/shared/rules/fights/monsters.ts";
import { replayActivity } from "@/shared/rules/health/health.ts";
import {
  addDays,
  localDate,
  startOfDate,
} from "@/shared/rules/streaks/streaks.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

// The longest period, a month, can start this many days before it ends, so
// check-offs this long before a user's health began can still save a
// period that ends after it.
const LONGEST_PERIOD_DAYS = 31;
const MILLISECONDS_PER_SECOND = 1000;

interface OpenGrimoire extends GrimoireRef {
  readonly timeZone: string;
}

function cadenceOf(value: string): Cadence {
  return CADENCES.find((each) => each === value) ?? "daily";
}

// Every quest open to the user, by id, with its owner's time zone.
async function openGrimoires(
  db: Database,
  user: UserId,
): Promise<ReadonlyMap<GrimoireId, OpenGrimoire>> {
  const rows = await db
    .select({
      id: quests.id,
      name: quests.name,
      timeZone: users.timeZone,
    })
    .from(quests)
    .innerJoin(users, eq(users.id, quests.userId))
    .where(grimoireOpenTo(user));
  return new Map(
    rows.flatMap(({ id, name, timeZone }) => {
      const questId = parseGrimoireId(id);
      if (questId === undefined) {
        return [];
      }
      return [[questId, { id: questId, name, timeZone }]];
    }),
  );
}

// The user's events and healing they received from shared check-offs.
async function recordedEvents(
  db: Database,
  user: UserId,
  { since, timeZone }: { readonly since: Date; readonly timeZone: string },
  open: ReadonlyMap<GrimoireId, OpenGrimoire>,
): Promise<{
  readonly events: readonly RecordedEvent[];
  readonly receivedHealing: readonly ReceivedHealing[];
}> {
  const fields = {
    id: events.id,
    event: events.event,
    cadence: events.checkOffCadence,
    questId: events.questId,
    source: events.source,
    earnedQuestId: events.earnedQuestId,
    earnedSource: events.earnedSource,
    gainedAt: events.gainedAt,
    recordedAt: events.recordedAt,
  };
  const rows = await db
    .select({ ...fields, received: sql<boolean>`false` })
    .from(events)
    .where(and(eventOwnedBy(user), gte(events.recordedAt, since)))
    .unionAll(
      db
        .select({ ...fields, received: sql<boolean>`true` })
        .from(sharedHealing)
        .innerJoin(events, eq(events.id, sharedHealing.eventId))
        .where(
          and(eq(sharedHealing.userId, user), gte(events.recordedAt, since)),
        ),
    )
    .orderBy(asc(events.gainedAt), asc(events.id));
  const own: RecordedEvent[] = [];
  const receivedHealing: ReceivedHealing[] = [];
  for (const row of rows) {
    const event = EVENT_KIND.safeParse(row.event).data;
    if (event === undefined || event === "slaying") {
      continue;
    }
    let scope = row.questId;
    if (row.earnedSource !== null) {
      scope = row.earnedQuestId;
    }
    const source = row.earnedSource ?? row.source;
    const questId = parseGrimoireId(scope ?? "");
    let quest: OpenGrimoire | undefined;
    if (questId !== undefined) {
      quest = open.get(questId);
    }
    let named: GrimoireRef | undefined;
    if (quest !== undefined) {
      named = { id: quest.id, name: quest.name };
    }
    const checkOffQuestId = parseGrimoireId(row.questId ?? "");
    if (row.received) {
      receivedHealing.push({
        recordedAt: row.recordedAt,
        checkOffQuestId,
      });
    } else {
      own.push({
        id: row.id,
        event,
        source,
        questId,
        taskKey: `${scope ?? "null"} ${source}`,
        checkOffQuestId,
        gainedAt: row.gainedAt,
        recordedAt: row.recordedAt,
        timeZone: quest?.timeZone ?? timeZone,
        quest: named,
        cadence: row.cadence ?? undefined,
      });
    }
  }
  return { events: own, receivedHealing };
}

// The tasks of quests open to the user in Home's order, with check-off
// moments for replaying missed periods and whether each task is done now.
async function watchedTasks(
  db: Database,
  user: UserId,
  { since, now }: { readonly since: Date; readonly now: Date },
): Promise<readonly WatchedTask[]> {
  const rows = await db
    .select({
      questId: quests.id,
      grimoireName: quests.name,
      status: quests.status,
      timeZone: users.timeZone,
      joinedAt: grimoireMembers.joinedAt,
      number: tasks.taskNumber,
      list: tasks.listId,
      text: tasks.text,
      recurring: tasks.recurring,
      cadence: tasks.cadence,
      recurringSince: tasks.recurringSince,
      movedAt: tasks.movedAt,
      createdAt: tasks.createdAt,
      done: checkedOffAt(now).mapWith(Boolean),
    })
    .from(tasks)
    .innerJoin(passages, eq(passages.id, tasks.listId))
    .innerJoin(quests, eq(quests.id, tasks.questId))
    .innerJoin(users, eq(users.id, quests.userId))
    .leftJoin(
      grimoireMembers,
      and(
        eq(grimoireMembers.questId, quests.id),
        eq(grimoireMembers.userId, user),
      ),
    )
    .where(
      and(grimoireOpenTo(user), taskOpenTo(user), isNotNull(tasks.taskNumber)),
    )
    .orderBy(
      asc(quests.createdAt),
      asc(quests.id),
      asc(passages.position),
      asc(tasks.position),
      asc(tasks.id),
    );
  const questIds = [
    ...new Set(
      rows.flatMap(({ questId, status, recurring }) => {
        if (recurring && status === "active") {
          return [questId];
        }
        return [];
      }),
    ),
  ];
  const checkOffs = await db
    .select({
      questId: events.questId,
      source: events.source,
      gainedAt: events.gainedAt,
      day: events.checkOffDay,
    })
    .from(events)
    .where(
      and(
        checkOffInGrimoireOpenTo(user),
        inArray(events.questId, questIds),
        gte(
          events.gainedAt,
          sql`${since.toISOString()}::timestamptz - make_interval(days => ${LONGEST_PERIOD_DAYS})`,
        ),
      ),
    );
  const moments = new Map<string, Date[]>();
  const days = new Map<string, string[]>();
  for (const { questId, source, gainedAt, day } of checkOffs) {
    const key = `${questId ?? "null"} ${source}`;
    if (day === null) {
      moments.set(key, [...(moments.get(key) ?? []), gainedAt]);
    } else {
      days.set(key, [...(days.get(key) ?? []), day]);
    }
  }
  return rows.flatMap((row) => {
    const questId = parseGrimoireId(row.questId);
    const list = PASSAGE_ID.safeParse(row.list).data;
    if (questId === undefined || list === undefined || row.number === null) {
      return [];
    }
    let watchedFrom = since;
    if (row.joinedAt !== null && row.joinedAt > since) {
      watchedFrom = row.joinedAt;
    }
    if (row.movedAt !== null && row.movedAt > watchedFrom) {
      watchedFrom = row.movedAt;
    }
    let cadence: Cadence | undefined;
    if (row.recurring) {
      cadence = cadenceOf(row.cadence);
    }
    return [
      {
        key: `${row.questId} ${row.number}`,
        quest: { id: questId, name: row.grimoireName },
        list,
        text: row.text,
        cadence,
        recurringSince: row.recurringSince ?? undefined,
        createdAt: row.createdAt,
        timeZone: row.timeZone,
        watchedFrom,
        done: row.done,
        active: row.status === "active",
        checkOffs: moments.get(`${row.questId} ${row.number}`) ?? [],
        movedCheckOffDays: days.get(`${row.questId} ${row.number}`),
      },
    ];
  });
}

const WORD_SAVE = z.object({
  essay: PASSAGE_ID,
  at: z.coerce.date(),
  words: z.coerce.number(),
  quest: z.guid(),
  active: z.boolean(),
});

async function essayFacts(
  db: Database,
  user: UserId,
  now: Date,
  open: ReadonlyMap<GrimoireId, OpenGrimoire>,
): Promise<{
  readonly essays: readonly FightEssay[];
  readonly words: readonly EssayWords[];
}> {
  const rows = await db
    .select({
      quest: passages.questId,
      active: sql<boolean>`${quests.status} = 'active'`,
    })
    .from(passages)
    .innerJoin(quests, eq(quests.id, passages.questId))
    .where(
      and(
        eq(passages.type, "essay"),
        inArray(passages.questId, [...open.keys()]),
      ),
    );
  const essays = rows.flatMap(({ quest, active }) => {
    const id = parseGrimoireId(quest);
    if (id === undefined) {
      return [];
    }
    const ref = open.get(id);
    if (ref === undefined) {
      return [];
    }
    return [{ quest: ref, active }];
  });
  if (essays.length === 0) {
    return { essays, words: [] };
  }
  // Group paragraph changes into whole saves before measuring each essay's
  // quest-day high. Other writers' changes affect the high for the essay.
  const result = await db.execute(sql`
    with changes as (
      select w.*, l.quest_id as quest, q.status = 'active' as active,
             ${dateInTimeZone(sql`w.at`, sql`owner.time_zone`)} as day,
             count(*) filter (where w.ends_change) over (
               partition by w.essay_id order by w.id rows between unbounded preceding and 1 preceding
             ) as change
      from ${essayWordChanges} w
      join ${passages} l on l.id = w.essay_id
      join ${quests} q on q.id = l.quest_id
      join ${users} owner on owner.id = q.user_id
      where w.at <= ${now.toISOString()}::timestamptz
        and q.id in (${sql.join(
          [...open.keys()].map((id) => sql`${id}::uuid`),
          sql`, `,
        )})
    ), whole as (
      select max(id) as id, essay_id as essay, user_id, at, quest, active, day, kind,
             sum(words_after - words_before) as delta
      from changes
      group by essay_id, change, user_id, at, quest, active, day, kind
      having bool_or(ends_change)
    ), totals as (
      select *, sum(delta) over (partition by essay, day order by id) as total
      from whole
    ), gains as (
      select *, total - greatest(0, max(total) over (
        partition by essay, day order by id rows between unbounded preceding and 1 preceding
      )) as words
      from totals
    )
    select essay, at, words, quest, active
    from gains where user_id = ${user}::uuid and kind = 'save' and delta > 0 and words > 0
    order by id
  `);
  const words = WORD_SAVE.array()
    .parse(result.rows)
    .flatMap((row) => {
      const id = parseGrimoireId(row.quest);
      if (id === undefined) {
        return [];
      }
      const quest = open.get(id);
      if (quest === undefined) {
        return [];
      }
      return [{ ...row, quest }];
    });
  return { essays, words };
}

async function fightFacts(
  db: Database,
  user: UserId,
  { since, now }: { readonly since: Date; readonly now: Date },
): Promise<readonly Fight[]> {
  const rows = await db
    .select({ record: fightRecords, fighter: fighters })
    .from(fightRecords)
    .innerJoin(
      fighters,
      and(eq(fighters.fightId, fightRecords.id), eq(fighters.userId, user)),
    )
    .where(
      and(
        eq(fightRecords.userId, user),
        isNull(fightRecords.deadline),
        gte(fightRecords.startedAt, since),
        lte(fightRecords.startedAt, now),
      ),
    )
    .orderBy(
      asc(fightRecords.startedAt),
      asc(fightRecords.id),
      asc(fighters.joinedAt),
      asc(fighters.id),
    );

  return [...Map.groupBy(rows, ({ record }) => record.id).values()].flatMap(
    (entries) => {
      const record = entries[0]?.record;
      if (record === undefined) {
        return [];
      }
      const monster = monsterById(record.monster);
      const id = FIGHT_ID.safeParse(record.id).data;
      if (id === undefined || monster === undefined) {
        return [];
      }
      let fledAt: Date | null = null;
      if (record.fledAt !== null && record.fledAt <= now) {
        ({ fledAt } = record);
      }
      return [
        {
          id,
          monster,
          startedAt: record.startedAt,
          fledAt,
          closedAt: record.closedAt ?? undefined,
          fighters: entries.map(({ fighter }) => ({
            ...fighter,
            id: FIGHTER_ID.parse(fighter.id),
          })),
        },
      ];
    },
  );
}

// Lifetime experience includes events from before health began.
// Slaying comes from replay.
async function countRecordedEvents(
  db: Database,
  user: UserId,
): Promise<EventCounts> {
  const rows = await db
    .select({ event: events.event, counts: sql<number>`count(*)::int` })
    .from(events)
    .where(eventOwnedBy(user))
    .groupBy(events.event);
  const counts: Record<Event, number> = { ...NO_EVENTS };
  for (const row of rows) {
    const event = EVENT_KIND.safeParse(row.event).data;
    if (event !== undefined && event !== "slaying") {
      counts[event] = row.counts;
    }
  }
  return counts;
}

interface ReplayRead extends ActivityReplay {
  readonly latest: readonly Fight[];
  readonly open: readonly GrimoireId[];
  readonly secondsLeft: number;
}

interface StoreFacts extends ActivityFacts {
  readonly open: ReadonlyMap<GrimoireId, OpenGrimoire>;
}

async function factsFor(
  tx: Transaction,
  user: UserId,
  now: Date,
): Promise<StoreFacts> {
  const [me] = await tx
    .select({
      since: users.healthSince,
      timeZone: users.timeZone,
    })
    .from(users)
    .where(eq(users.id, user));
  const since = me?.since ?? now;
  const timeZone = me?.timeZone ?? "UTC";
  // The replay uses one transaction snapshot and one database connection.
  // Finish each read before sending the next query on that connection.
  const open = await openGrimoires(tx, user);
  // react-doctor-disable-next-line react-doctor/server-sequential-independent-await
  const fights = await fightFacts(tx, user, { since, now });
  const recorded = await recordedEvents(tx, user, { since, timeZone }, open);
  // react-doctor-disable-next-line react-doctor/server-sequential-independent-await
  const watched = await watchedTasks(tx, user, { since, now });
  const { essays, words } = await essayFacts(tx, user, now, open);
  return {
    now,
    since,
    timeZone,
    ...recorded,
    essays,
    words,
    tasks: watched,
    fights,
    open,
  };
}

async function replayFrom(
  tx: Transaction,
  user: UserId,
  now: Date,
): Promise<ReplayRead> {
  const facts = await factsFor(tx, user, now);
  const open = new Set(facts.open.keys());
  const timeZones = new Set([facts.timeZone]);
  for (const { checkOffQuestId } of [
    ...facts.events,
    ...(facts.receivedHealing ?? []),
  ]) {
    if (checkOffQuestId !== undefined) {
      open.add(checkOffQuestId);
    }
  }
  for (const { timeZone } of facts.open.values()) {
    timeZones.add(timeZone);
  }
  const nextChanges = [...timeZones].map((zone) =>
    startOfDate(addDays(localDate(now, zone), 1), zone),
  );
  const secondsLeft = Math.min(
    ...nextChanges.map((change) =>
      Math.max(
        1,
        Math.floor(
          (change.getTime() - now.getTime()) / MILLISECONDS_PER_SECOND,
        ),
      ),
    ),
  );
  return {
    ...replayActivity(facts, await countRecordedEvents(tx, user)),
    open: [...open],
    secondsLeft,
    latest: facts.fights.filter(({ closedAt }) => closedAt === undefined),
  };
}

function readReplay(user: UserId, now?: Date): Promise<ReplayRead> {
  return withAppErrors("readActivity", () =>
    getDb().transaction(
      async (tx) => replayFrom(tx, user, now ?? (await databaseNow(tx))),
      {
        isolationLevel: "repeatable read",
        accessMode: "read only",
      },
    ),
  );
}

async function readActivity(user: UserId, now: Date): Promise<Activity> {
  return (await readReplay(user, now)).activity;
}

async function readActivityNow(user: UserId): Promise<Activity> {
  "use cache";
  const { activity, open, secondsLeft } = await readReplay(user);
  keepRead(user, open, secondsLeft);
  return activity;
}

type FightChange =
  | {
      readonly kind: "start";
      readonly monster: MonsterId;
    }
  | {
      readonly kind: "flee" | "undo-flee";
      readonly fight: FightId;
    };

// Release the database slots once another fight needs them. The closing
// time bounds replay even if a check-off that ended the fight is undone.
async function closeFightSlot(
  tx: Transaction,
  fight: FightId,
  endedAt: Date,
): Promise<void> {
  const now = new Date(endedAt.getTime() + 1);
  await tx
    .update(fightRecords)
    .set({ closedAt: now })
    .where(and(eq(fightRecords.id, fight), isNull(fightRecords.closedAt)));
  await tx
    .update(fighters)
    .set({
      leftAt: sql`greatest(${fighters.joinedAt}, ${now.toISOString()}::timestamptz)`,
      reason: "closed",
    })
    .where(and(eq(fighters.fightId, fight), isNull(fighters.leftAt)));
}

// A fight that has ended, by a slaying or a flee, keeps its slot until
// closed, so close it here. Undoing a flee passes the fight it reopens. The
// slot stays taken while the user is still in a fight that hasn't ended.
async function releaseFightSlot(
  tx: Transaction,
  replay: ReplayRead,
  reopening?: FightId,
): Promise<"free" | "taken"> {
  const fight = replay.latest.find((each) => each.id !== reopening);
  if (fight === undefined) {
    return "free";
  }
  const result = replay.results.get(fight.id);
  if (result !== undefined) {
    await closeFightSlot(tx, fight.id, result.endedAt);
    return "free";
  }
  const fighter = fight.fighters.find(({ leftAt }) => leftAt === null);
  if (fighter === undefined) {
    return "free";
  }
  const defeat = replay.defeats.get(fighter.id);
  if (defeat === undefined) {
    return "taken";
  }
  await tx
    .update(fighters)
    .set({ leftAt: defeat, reason: "release" })
    .where(eq(fighters.id, fighter.id));
  return "free";
}

interface FightWrite {
  readonly user: UserId;
  readonly now: Date;
  readonly replay: ReplayRead;
}

async function startFight(
  tx: Transaction,
  { user, now, replay }: FightWrite,
  change: Extract<FightChange, { kind: "start" }>,
): Promise<FightId | undefined> {
  const { monster: monsterId } = change;
  const { activity } = replay;
  const monster = monsterById(monsterId);
  if (
    activity.fight !== undefined ||
    activity.health === 0 ||
    monster === undefined ||
    !canHit(monster, activity.badlandsFightWork) ||
    monster.circle > activity.experience.circle
  ) {
    return undefined;
  }
  if ((await releaseFightSlot(tx, replay)) === "taken") {
    return undefined;
  }
  const values = {
    startedBy: user,
    monster: monster.id,
    startedAt: now,
  };
  const [fight] = await tx
    .insert(fightRecords)
    .values({ ...values, userId: user })
    .returning({ id: fightRecords.id });
  const id = FIGHT_ID.parse(fight?.id);
  await tx
    .insert(fighters)
    .values({ fightId: id, userId: user, joinedAt: now });
  return id;
}

async function undoFlee(
  tx: Transaction,
  { user, replay }: FightWrite,
  fight: Fight,
): Promise<"resumed" | "unavailable"> {
  if (
    fight.fledAt !== null ||
    replay.activity.fight !== undefined ||
    replay.activity.health === 0
  ) {
    return "unavailable";
  }
  const result = replay.results.get(fight.id);
  if (result?.outcome === "slaying") {
    return "unavailable";
  }
  const [latest] = await tx
    .select()
    .from(fighters)
    .where(eq(fighters.userId, user))
    .orderBy(desc(fighters.joinedAt), desc(fighters.leftAt))
    .limit(1);
  if (
    latest?.fightId !== fight.id ||
    latest.reason !== "fled" ||
    latest.leftAt === null
  ) {
    return "unavailable";
  }
  if ((await releaseFightSlot(tx, replay, fight.id)) === "taken") {
    return "unavailable";
  }
  await tx
    .update(fighters)
    .set({ leftAt: null, reason: null })
    .where(eq(fighters.id, latest.id));
  return "resumed";
}

async function changeWithin(
  tx: Transaction,
  user: UserId,
  change: FightChange,
): Promise<FightId | undefined> {
  const [me] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, user))
    .for("update");
  if (me === undefined) {
    return undefined;
  }
  const now = await databaseNow(tx, sql`statement_timestamp()`);
  const replay = await replayFrom(tx, user, now);
  const { activity } = replay;
  if (change.kind === "start") {
    return startFight(tx, { user, now, replay }, change);
  }
  const fight = replay.latest.find(({ id }) => id === change.fight);
  if (fight === undefined) {
    return undefined;
  }
  if (change.kind === "undo-flee") {
    const undone = await undoFlee(tx, { user, now, replay }, fight);
    if (undone === "resumed") {
      return fight.id;
    }
    return undefined;
  }
  if (activity.fight?.id !== fight.id) {
    return undefined;
  }
  const [departing] = await tx
    .update(fighters)
    .set({ leftAt: now, reason: "fled" })
    .where(
      and(
        eq(fighters.fightId, fight.id),
        eq(fighters.userId, user),
        isNull(fighters.leftAt),
      ),
    )
    .returning({ id: fighters.id });
  if (departing !== undefined) {
    return fight.id;
  }
  return undefined;
}

const FIGHT_WRITE_RETRIES = 3;
const WRITE_CONFLICT = z.object({
  code: z.string(),
  constraint: z.string().optional(),
});

// The database's own error, under the query errors Drizzle wraps it in.
// Stops at an error it has already passed, in case the causes form a loop.
function databaseError(error: unknown): unknown {
  const passed = new Set<unknown>();
  let innermost = error;
  while (innermost instanceof DrizzleQueryError && !passed.has(innermost)) {
    passed.add(innermost);
    innermost = innermost.cause;
  }
  return innermost;
}

function canRetryFightWrite(error: unknown): boolean {
  const conflict = WRITE_CONFLICT.safeParse(databaseError(error)).data;
  // Concurrent starts can also surface as a uniqueness conflict when both
  // transactions took their snapshots before either acquired the account lock.
  return (
    conflict?.code === "40001" ||
    (conflict?.code === "23505" &&
      (conflict.constraint === "fights_one_open_home_idx" ||
        conflict.constraint === "fighters_one_active_idx"))
  );
}

async function saveFightChange(
  user: UserId,
  change: FightChange,
  retries: number,
): Promise<FightId | undefined> {
  try {
    return await getDb().transaction((tx) => changeWithin(tx, user, change), {
      isolationLevel: "serializable",
    });
  } catch (error) {
    if (retries > 0 && canRetryFightWrite(error)) {
      return saveFightChange(user, change, retries - 1);
    }
    throw error;
  }
}

async function changeFight(
  user: UserId,
  change: FightChange,
): Promise<"saved" | "unavailable"> {
  const saved = await withAppErrors("change fight", () =>
    saveFightChange(user, change, FIGHT_WRITE_RETRIES),
  );
  if (saved === undefined) {
    return "unavailable";
  }
  expireReads({
    accounts: [user],
  });
  return "saved";
}

export { changeFight, readActivity, readActivityNow };
