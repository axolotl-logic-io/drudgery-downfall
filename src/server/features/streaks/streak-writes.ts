import { and, eq, gte, lt, type SQL, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { checkOffDamage } from "@/rules/features/fights/monsters.ts";
import { addPeriods, periodOf } from "@/rules/features/streaks/streaks.ts";
import { newCheckOff, openGrimoire } from "@/server/features/experience/check-off-parts.ts";
import { checkOff } from "@/server/features/passages/check-off-writes.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import { settleSkirmish, skirmishToHit } from "@/server/features/skirmishes/skirmish-hits.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { checkOffDay } from "@/server/shared/db/grimoire-today.ts";
import { lockTask } from "@/server/shared/db/grimoire-write-lock.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { STREAK_TABLE_PERIODS } from "@/shared/constants/streaks.ts";
import { localDate, startOfDate } from "@/shared/local-date.ts";

type MarkResult =
  | { readonly kind: "missing" | "out-of-range" }
  | {
      readonly kind: "saved";
      readonly change?: {
        readonly passageId: PassageId;
        readonly version: number;
      };
    };

interface Marker {
  /** Everyone whose activity the change affects. */
  readonly accounts: UserId[];
  readonly user: UserId;
  readonly grimoireId: GrimoireId;
  readonly now?: Date | undefined;
}

async function markWithin(
  tx: Transaction,
  { accounts, user, grimoireId, now }: Marker,
  { number, date, done }: MarkChange,
): Promise<MarkResult> {
  const locked = await lockTask(tx, user, { grimoireId, number }, now);
  if (locked?.status !== "active" || !locked.task.recurring) {
    return { kind: "missing" };
  }
  const { task, timeZone, today, fighters, isInFight } = locked;
  const { cadence } = task;
  const period = periodOf(date, cadence);
  const current = periodOf(today, cadence);
  if (period === current) {
    const saved = await checkOff(tx, user, locked, {
      checkedOff: done,
      now,
    });
    if (saved === "missing") {
      return { kind: "missing" };
    }
    if (saved === "unchanged") {
      return { kind: "saved" };
    }
    accounts.push(...(saved.affected ?? []));
    const { passageId } = task;
    return { kind: "saved", change: { passageId, version: saved.version } };
  }
  if (period > current || period < addPeriods(today, cadence, 1 - STREAK_TABLE_PERIODS)) {
    return { kind: "out-of-range" };
  }
  await saveEndedFights(tx, fighters);
  const source = String(number);
  const ownerDate = checkOffDay(sql`${timeZone}`);
  const inPeriod = and(
    eq(events.grimoireId, grimoireId),
    eq(events.event, "checking-off"),
    eq(events.source, source),
    gte(ownerDate, sql`${period}::date`),
    lt(ownerDate, sql`${addPeriods(period, cadence, 1)}::date`),
  );
  let change: SQL;
  let skirmish: SkirmishId | undefined;
  if (done) {
    if (isInFight) {
      skirmish = await skirmishToHit(tx, user, {
        damageTo: (monster) => checkOffDamage(monster, cadence),
        now,
        due: startOfDate(addPeriods(period, cadence, 1), timeZone),
      });
    }
    const added = localDate(task.createdAt, timeZone);
    const day = periodOf(added, cadence) === period ? added : period;
    change = newCheckOff(user, {
      source,
      cadence,
      gainedAt: sql`(${day}::date + time '12:00') at time zone ${timeZone}`,
      recordedAt: databaseInstant(now),
      unless: inPeriod,
      skirmish,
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
  accounts.push(...(await settleSkirmish(tx, skirmish)));
  return { kind: "saved" };
}

function markTaskPeriod(
  user: UserId,
  grimoireId: GrimoireId,
  change: MarkChange,
  now?: Date,
): Promise<MarkResult> {
  const accounts = [user];
  const changed = { accounts, grimoires: [grimoireId] };
  return saveChange({ name: "markTaskPeriod", user, changed }, (tx) =>
    markWithin(tx, { accounts, user, grimoireId, now }, change),
  );
}

export { markTaskPeriod };
