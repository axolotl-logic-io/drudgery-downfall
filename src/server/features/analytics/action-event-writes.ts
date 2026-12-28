import { and, eq, type SQL, sql } from "drizzle-orm";
import type {
  ActionName,
  ActionOutcome,
  ActionReason,
} from "@/domain/features/analytics/usage-event.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  type FightSnapshot,
  readFightSnapshot,
} from "@/server/features/analytics/fight-snapshot.ts";
import { countSignedOut } from "@/server/features/analytics/signed-out-count.ts";
import { usageWrite } from "@/server/shared/analytics/tracking-write.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import {
  grimoireOpenTo,
  passageOpenTo,
  taskOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { actionEvents } from "@/server/shared/db/tables/usage-events.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { readReleaseIfSet } from "@/server/shared/env.ts";

interface FinishedAction {
  readonly action: ActionName;
  readonly at: Date;
  readonly user?: UserId | undefined;
  readonly place: {
    readonly grimoireId?: GrimoireId | undefined;
    readonly passageId?: PassageId | undefined;
    readonly taskId?: TaskId | undefined;
  };
  readonly outcome: ActionOutcome;
  readonly reason?: ActionReason | undefined;
  readonly durationMs: number;
  readonly isCombined: boolean;
}

const UTC_DAY_LENGTH = 10;

// The place can be gone by now, or the request can name one that this account
// can't open. Either way the column stays empty. The lock keeps the place until
// the row is saved, because the row can't point to a place that just went.
function openGrimoire(user: UserId, id: GrimoireId | undefined): SQL {
  if (id === undefined) {
    return sql`null::uuid`;
  }
  return sql`(select ${grimoires.id} from ${grimoires}
    where ${and(eq(grimoires.id, id), grimoireOpenTo(user))}
    for key share)`;
}

function openPassage(user: UserId, id: PassageId | undefined): SQL {
  if (id === undefined) {
    return sql`null::uuid`;
  }
  return sql`(select ${passages.id} from ${passages}
    where ${and(eq(passages.id, id), passageOpenTo(user))}
    for key share)`;
}

function savedFight({ fightId }: FightSnapshot): SQL {
  return sql`(select ${fightRecords.id} from ${fightRecords}
    where ${fightRecords.id} = ${fightId}::uuid
    for key share)`;
}

function combineKey(
  user: UserId,
  { action, at, place, outcome, reason, isCombined }: FinishedAction,
  { fightId, fightState }: FightSnapshot,
): string | null {
  if (!isCombined) {
    return null;
  }
  return [
    user,
    action,
    outcome,
    reason,
    place.grimoireId,
    place.passageId,
    at.toISOString().slice(0, UTC_DAY_LENGTH),
    fightId,
    fightState,
  ].join("|");
}

async function withPassage(
  tx: Transaction,
  user: UserId,
  finished: FinishedAction,
): Promise<FinishedAction> {
  const { place } = finished;
  if (place.passageId !== undefined || place.taskId === undefined) {
    return finished;
  }
  const [task] = await tx
    .select({ passageId: tasks.passageId })
    .from(tasks)
    .where(and(eq(tasks.id, place.taskId), taskOpenTo(user)));
  return { ...finished, place: { ...place, passageId: task?.passageId } };
}

// The account can go during the save too. Its lock leaves the row out then.
async function insertAction(
  tx: Transaction,
  user: UserId,
  finished: FinishedAction,
  fight: FightSnapshot,
): Promise<void> {
  const { action, place, outcome, reason, durationMs } = finished;
  const at = databaseInstant(finished.at);
  const endedAt = fight.fightEndedAt?.toISOString() ?? null;
  await tx.execute(sql`
    insert into ${actionEvents} (
      at, last_at, user_id, grimoire_id, passage_id, source, action, outcome,
      reason, duration_ms, release, combine_key, fight_id, monster,
      monster_health, player_health, fight_state, fight_ended_at
    )
    select ${at}, ${at}, ${users.id}, ${openGrimoire(user, place.grimoireId)},
      ${openPassage(user, place.passageId)}, 'server', ${action}, ${outcome},
      ${reason ?? null}, ${durationMs}::integer, ${readReleaseIfSet() ?? null},
      ${combineKey(user, finished, fight)}, ${savedFight(fight)},
      ${fight.monster}, ${fight.monsterHealth}::double precision,
      ${fight.playerHealth}::double precision, ${fight.fightState},
      ${endedAt}::timestamptz
    from ${users}
    where ${users.id} = ${user} and ${users.isAnalyticsOn}
    for key share of ${users}
    on conflict (combine_key) do update set
      count = ${actionEvents.count} + 1,
      last_at = greatest(${actionEvents.lastAt}, excluded.last_at),
      duration_ms = greatest(${actionEvents.durationMs}, excluded.duration_ms),
      release = excluded.release,
      monster_health = excluded.monster_health,
      player_health = excluded.player_health
  `);
}

async function saveAction(finished: FinishedAction): Promise<void> {
  const { user, action, outcome, at } = finished;
  if (user === undefined) {
    await usageWrite("countSignedOut", (tx) =>
      countSignedOut(tx, action, outcome, at),
    );
    return;
  }
  const fight = await readFightSnapshot(user);
  await usageWrite("saveAction", async (tx) =>
    insertAction(tx, user, await withPassage(tx, user, finished), fight),
  );
}

export type { FinishedAction };
export { saveAction };
