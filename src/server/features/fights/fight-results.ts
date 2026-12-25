// Saves how fights ended. A finished fight never changes, but a replay follows
// every edit to the past. So a write that can change what a replay reads from
// the past first saves the results of the fights that have ended
// (saveEndedFights), after its lock. A replay then shows those fights from
// their results.
//
// Checking a task off now, adding or splitting tasks, saving an essay, and
// starting or fleeing a fight only add to the present, so they save none.
//
// A fight can end between an edit's replay and its commit. It has no result
// yet, so that one edit can still change it.
import { inArray, sql } from "drizzle-orm";
import type { FightId, SavedResult } from "@/domain/features/fights/fight.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface EndedFight {
  readonly id: FightId;
  readonly result: SavedResult;
}

async function endedFights(
  tx: Transaction,
  [person, ...others]: readonly UserId[],
): Promise<readonly EndedFight[]> {
  if (person === undefined) {
    return [];
  }
  const { fights, results } = await replayFrom(tx, person, {
    clock: sql`statement_timestamp()`,
  });
  const ended = fights.flatMap(({ id, result: saved }) => {
    const result = results.get(id);
    return saved === null && result !== undefined ? [{ id, result }] : [];
  });
  return [...ended, ...(await endedFights(tx, others))];
}

// Saves the results of these people's ended fights that have none: those that
// the write's lock found (unsavedFighters in
// src/server/shared/db/account-write-lock.ts).
//
// The update takes the accounts before the fights, as a fight's own change
// does, so the two never wait for each other. Another save, or an Undo of Flee,
// can commit while this waits. This then finds a result, or a fight that isn't
// fled any more, and leaves it.
async function saveEndedFights(
  tx: Transaction,
  people: readonly UserId[],
): Promise<void> {
  const ended = await endedFights(tx, people);
  if (ended.length === 0) {
    return;
  }
  const accounts = tx
    .select({ id: users.id })
    .from(users)
    .where(inArray(users.id, [...people]))
    .orderBy(users.id)
    .for("key share");
  await tx.execute(sql`
    with ended as (
      select fights.id, saved.result
      from jsonb_to_recordset(${JSON.stringify(ended)}::jsonb)
        as saved (id uuid, result jsonb)
        join fights on fights.id = saved.id
      where fights.user_id = any(array(${accounts}))
        and fights.result is null
        and (
          saved.result ->> 'outcome' <> 'fled'
          or date_trunc('milliseconds', coalesce(fights.fled_at, fights.closed_at))
            = (saved.result ->> 'endedAt')::timestamptz
        )
      order by fights.id
      for no key update of fights
    )
    update fights set result = ended.result
    from ended where fights.id = ended.id
  `);
}

export { saveEndedFights };
