// Marks a quest's recurring task done or not for a period, for its streaks
// (src/rules/features/streaks/streaks.ts). The history and tasks Home reads are
// in src/server/db/features/streaks/streak-reads.ts.
import { and, eq, gte, lt, type SQL, sql } from "drizzle-orm";
import { STREAK_TABLE_PERIODS } from "@/constants/features/streaks/streaks.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { addPeriods, periodOf } from "@/rules/features/streaks/streaks.ts";
import {
  newCheckOff,
  openGrimoire,
} from "@/server/db/features/experience/check-off-parts.ts";
import { checkOff } from "@/server/db/features/passages/check-off-writes.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import { dateInTimeZone } from "@/server/db/shared/grimoire-today.ts";
import { lockTask } from "@/server/db/shared/grimoire-write-lock.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import { events } from "@/server/db/tables/events.ts";
import { localDate } from "@/util/shared/local-date.ts";

type MarkResult =
  | { readonly result: "unavailable" }
  | {
      readonly result: "saved";
      // The change to the task's list that an Undo reverses. None when the
      // task was marked so already, or for an earlier period.
      readonly change?: {
        readonly listId: PassageId;
        readonly version: number;
      };
    };

interface Marker {
  readonly user: UserId;
  readonly questId: GrimoireId;
  readonly now?: Date | undefined;
}

async function markWithin(
  tx: Transaction,
  { user, questId, now }: Marker,
  { number, date, done }: MarkChange,
): Promise<MarkResult> {
  const locked = await lockTask(tx, user, { questId, number }, now);
  if (locked?.status !== "active" || !locked.task.recurring) {
    return { result: "unavailable" };
  }
  const { task, timeZone, today } = locked;
  const { cadence } = task;
  const period = periodOf(date, cadence);
  const current = periodOf(today, cadence);
  if (period === current) {
    const saved = await checkOff(tx, user, task, done);
    if (saved === "missing") {
      return { result: "unavailable" };
    }
    if (saved === "unchanged") {
      return { result: "saved" };
    }
    const { listId } = task;
    return { result: "saved", change: { listId, version: saved.version } };
  }
  if (
    period > current ||
    period < addPeriods(today, cadence, 1 - STREAK_TABLE_PERIODS)
  ) {
    return { result: "unavailable" };
  }
  const source = String(number);
  const gainedOn = dateInTimeZone(sql`${events.gainedAt}`, sql`${timeZone}`);
  const ownerDate = sql`coalesce(${events.checkOffDay}, ${gainedOn})`;
  const inPeriod = and(
    eq(events.questId, questId),
    eq(events.event, "checking-off"),
    eq(events.source, source),
    gte(ownerDate, sql`${period}::date`),
    lt(ownerDate, sql`${addPeriods(period, cadence, 1)}::date`),
  );
  let change: SQL;
  if (done) {
    // The period's first date, or the date the task was added when that
    // falls inside the period, so the check-off counts after it.
    const added = localDate(task.createdAt, timeZone);
    let day = period;
    if (periodOf(added, cadence) === period) {
      day = added;
    }
    change = newCheckOff(user, {
      source,
      cadence,
      // Noon that day, well inside it in the owner's time zone.
      gainedAt: sql`(${day}::date + time '12:00') at time zone ${timeZone}`,
      recordedAt: databaseInstant(now),
      unless: inPeriod,
    });
  } else {
    change = sql`
      taken_back as (
        delete from events
        where quest_id = (select id from open_quest) and ${inPeriod}
      )
    `;
  }
  const { rows } = await tx.execute(sql`
    with open_quest as (${openGrimoire(user, questId)}),
    ${change}
    select id from open_quest
  `);
  if (rows.length === 0) {
    return { result: "unavailable" };
  }
  return { result: "saved" };
}

// Mark the selected period by the quest owner's clock. The current period
// uses the ordinary check-off and its Undo. Earlier periods edit history.
// "unavailable" when the task can't be marked for the period: the task or its
// quest is gone or not open to user, the quest isn't active, or the period is
// outside the table Home shows.
async function markTaskPeriod(
  user: UserId,
  questId: GrimoireId,
  change: MarkChange,
  now?: Date,
): Promise<MarkResult> {
  const outcome = await writeTransaction("markTaskPeriod", (tx) =>
    markWithin(tx, { user, questId, now }, change),
  );
  // "unavailable" can mean the page is out of date, so its reads expire to
  // show what can be marked now.
  expireReads({ accounts: [user], quests: [questId] });
  return outcome;
}

export { markTaskPeriod };
