import { inArray, sql } from "drizzle-orm";
import type { FighterId, StayResult } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface EndedStay {
  readonly id: FighterId;
  readonly result: StayResult;
}

async function endedStays(
  tx: Transaction,
  [person, ...others]: readonly UserId[],
): Promise<readonly EndedStay[]> {
  if (person === undefined) {
    return [];
  }
  const { unsavedResults } = await replayFrom(tx, person, {
    clock: sql`statement_timestamp()`,
  });
  return [...unsavedResults, ...(await endedStays(tx, others))];
}

async function saveStays(
  tx: Transaction,
  people: readonly UserId[],
  ended: readonly EndedStay[],
): Promise<void> {
  if (ended.length === 0) {
    return;
  }
  const accounts = tx
    .select({ id: users.id })
    .from(users)
    .where(inArray(users.id, [...people]))
    .orderBy(users.id)
    .for("key share");
  // The site no longer has experience, but the build that is live during a release
  // can't read a result without it. A later release can leave it out.
  const saved = ended.map(({ id, result }) => ({ id, result: { ...result, experience: 0 } }));
  await tx.execute(sql`
    with ended as (
      select stays.id, stays.skirmish_id, saved.result
      from jsonb_to_recordset(${JSON.stringify(saved)}::jsonb)
        as saved (id uuid, result jsonb)
        join skirmish_fighters as stays on stays.id = saved.id
        join skirmishes on skirmishes.id = stays.skirmish_id
      where stays.user_id = any(array(${accounts}))
        and stays.result is null
        and (
          saved.result ->> 'outcome' <> 'fled'
          or date_trunc('milliseconds', coalesce(stays.left_at, skirmishes.ended_at))
            = (saved.result ->> 'endedAt')::timestamptz
        )
      order by skirmishes.id, stays.id
      for no key update of skirmishes, stays
    ),
    settled as (
      update skirmishes
      set outcome = ended.result ->> 'outcome', ended_at = (ended.result ->> 'endedAt')::timestamptz
      from ended
      where skirmishes.id = ended.skirmish_id
        and skirmishes.ended_at is null
        and ended.result ->> 'outcome' in ('slaying', 'defeated')
    )
    update skirmish_fighters set result = ended.result
    from ended where skirmish_fighters.id = ended.id
  `);
}

/**
 * Saves how the finished correspondence fights of these people went. Every
 * write that can change old work calls it first, because that work decides
 * how much the monster hurt them. It locks each fight, so it can't save a flight
 * that an Undo takes back at the same time.
 */
async function saveEndedFights(tx: Transaction, people: readonly UserId[]): Promise<void> {
  await saveStays(tx, people, await endedStays(tx, people));
}

export { saveEndedFights, saveStays };
