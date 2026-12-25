// Marks a grimoire's recurring task done or not for a period, for its streaks
// (src/rules/features/streaks/streaks.ts). The history and tasks Home reads are
// in src/server/features/streaks/streak-reads.ts.
import { and, eq, gte, lt, type SQL, sql } from "drizzle-orm";
import { STREAK_TABLE_PERIODS } from "@/constants/features/streaks/streaks.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { addPeriods, periodOf } from "@/rules/features/streaks/streaks.ts";
import {
  newCheckOff,
  openGrimoire,
} from "@/server/features/experience/check-off-parts.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import { checkOff } from "@/server/features/passages/check-off-writes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { lockTask } from "@/server/shared/db/grimoire-write-lock.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { localDate } from "@/util/shared/local-date.ts";

type MarkResult =
  | { readonly kind: "missing" | "out-of-range" }
  | {
      readonly kind: "saved";
      // The change to the task's passage that an Undo reverses. None when the
      // task was marked so already, or for an earlier period.
      readonly change?: {
        readonly passageId: PassageId;
        readonly version: number;
      };
    };

interface Marker {
  readonly user: UserId;
  readonly grimoireId: GrimoireId;
  readonly now?: Date | undefined;
}

async function markWithin(
  tx: Transaction,
  { user, grimoireId, now }: Marker,
  { number, date, done }: MarkChange,
): Promise<MarkResult> {
  const locked = await lockTask(tx, user, { grimoireId, number }, now);
  if (locked?.status !== "active" || !locked.task.recurring) {
    return { kind: "missing" };
  }
  const { task, timeZone, today, fighters } = locked;
  const { cadence } = task;
  const period = periodOf(date, cadence);
  const current = periodOf(today, cadence);
  if (period === current) {
    const saved = await checkOff(tx, user, locked, done);
    if (saved === "missing") {
      return { kind: "missing" };
    }
    if (saved === "unchanged") {
      return { kind: "saved" };
    }
    const { passageId } = task;
    return { kind: "saved", change: { passageId, version: saved.version } };
  }
  if (
    period > current ||
    period < addPeriods(today, cadence, 1 - STREAK_TABLE_PERIODS)
  ) {
    return { kind: "out-of-range" };
  }
  await saveEndedFights(tx, fighters);
  const source = String(number);
  const gainedOn = dateInTimeZone(sql`${events.gainedAt}`, sql`${timeZone}`);
  const ownerDate = sql`coalesce(${events.checkOffDay}, ${gainedOn})`;
  const inPeriod = and(
    eq(events.grimoireId, grimoireId),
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
    const day = periodOf(added, cadence) === period ? added : period;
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
        where grimoire_id = (select id from open_grimoire) and ${inPeriod}
      )
    `;
  }
  const { rows } = await tx.execute(sql`
    with open_grimoire as (${openGrimoire(user, grimoireId)}),
    ${change}
    select id from open_grimoire
  `);
  if (rows.length === 0) {
    return { kind: "missing" };
  }
  return { kind: "saved" };
}

// Mark the selected period by the grimoire owner's clock. The current period
// uses the ordinary check-off and its Undo. Earlier periods edit history.
// "missing" when the task can't be marked: it or its grimoire is gone or not
// open to user, it doesn't repeat, or the grimoire isn't Active. "out-of-range"
// when the period is outside the table Home shows.
async function markTaskPeriod(
  user: UserId,
  grimoireId: GrimoireId,
  change: MarkChange,
  now?: Date,
): Promise<MarkResult> {
  const outcome = await writeTransaction("markTaskPeriod", (tx) =>
    markWithin(tx, { user, grimoireId, now }, change),
  );
  // A refusal can mean the page is out of date, so its reads expire to show what
  // can be marked now.
  expireReads({ accounts: [user], grimoires: [grimoireId] });
  return outcome;
}

export { markTaskPeriod };
