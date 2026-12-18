// The tallies of a quest's tally lists and their totals on each date
// (src/shared/domain/tallies/tally.ts). Increments and day totals earn no experience, and
// stay outside a list's undo.

import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import {
  grimoireOpenTo,
  passageOpenTo,
  spellOpenTo,
  tallyDayOpenTo,
} from "@/server/infrastructure/db/owner-scope.ts";
import { getDb, inTransaction } from "@/server/infrastructure/db/client.ts";
import { databaseInstant } from "@/server/infrastructure/db/database-clock.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages, spells } from "@/server/infrastructure/db/tables/passages.ts";
import { tallyDays } from "@/server/infrastructure/db/tables/tallies.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { keepGrimoireReadToday } from "@/server/reads/grimoires/grimoire-reads.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import { dateInTimeZone, GRIMOIRE_TODAY } from "@/server/shared/grimoires/grimoire-today.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID, type SpellId } from "@/shared/domain/passages/spell.ts";
import { addDays, type LocalDate } from "@/shared/domain/streaks/streaks.ts";
import {
  TALLY_DAYS,
  type Tally,
  type TallyDay,
  type TallyGrimoire,
} from "@/shared/domain/tallies/tally.ts";

// What a change to a tally found: saved; no such tally open to the user;
// a date outside the last TALLY_DAYS up to the quest's today; or a total
// past what a day can hold.
type TallyResult = "saved" | "missing" | "out-of-range" | "too-large";

// Each tally's totals on the dates from first to last, by its id.
async function readDays(
  user: UserId,
  ids: readonly string[],
  { first, last }: { readonly first: LocalDate; readonly last: LocalDate },
): Promise<ReadonlyMap<string, TallyDay[]>> {
  const rows = await getDb()
    .select({
      id: tallyDays.listItemId,
      date: tallyDays.localDate,
      total: tallyDays.total,
    })
    .from(tallyDays)
    .where(
      and(
        inArray(tallyDays.listItemId, [...ids]),
        tallyDayOpenTo(user),
        gte(tallyDays.localDate, first),
        lte(tallyDays.localDate, last),
      ),
    )
    .orderBy(asc(tallyDays.localDate));
  const found = new Map<string, TallyDay[]>();
  for (const { id, date, total } of rows) {
    found.set(id, [...(found.get(id) ?? []), { date, total }]);
  }
  return found;
}

// The sum of each tally's totals over every date, by its id.
async function readSums(
  user: UserId,
  ids: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  const rows = await getDb()
    .select({
      id: tallyDays.listItemId,
      sum: sql<string>`sum(${tallyDays.total})::text`,
    })
    .from(tallyDays)
    .where(and(inArray(tallyDays.listItemId, [...ids]), tallyDayOpenTo(user)))
    .groupBy(tallyDays.listItemId);
  return new Map(rows.map(({ id, sum }) => [id, sum]));
}

// The quest's tallies, in list order across its tally lists, with their
// totals on the last TALLY_DAYS dates up to the quest's today, or
// undefined when the quest isn't open to user.
async function readGrimoireTallies(
  user: UserId,
  questId: GrimoireId,
  now?: Date,
): Promise<TallyGrimoire | undefined> {
  "use cache";
  await keepGrimoireReadToday(user, questId);
  return await withAppErrors("readQuestTallies", async () => {
    const db = getDb();
    const [quest] = await db
      .select({
        name: quests.name,
        today: sql<string>`${dateInTimeZone(databaseInstant(now), sql`${users.timeZone}`)}::text`,
      })
      .from(quests)
      .innerJoin(users, eq(users.id, quests.userId))
      .where(and(eq(quests.id, questId), grimoireOpenTo(user)));
    if (quest === undefined) {
      return;
    }
    const rows = await db
      .select({
        id: spells.id,
        listId: spells.listId,
        text: spells.text,
      })
      .from(spells)
      .innerJoin(passages, eq(passages.id, spells.listId))
      .where(
        and(
          eq(spells.questId, questId),
          spellOpenTo(user),
          passageOpenTo(user),
          eq(passages.type, "tally"),
        ),
      )
      .orderBy(passages.position, spells.position, spells.id);
    const ids = rows.map(({ id }) => id);
    let days: ReadonlyMap<string, TallyDay[]> = new Map();
    let sums: ReadonlyMap<string, string> = new Map();
    if (ids.length > 0) {
      [days, sums] = await Promise.all([
        readDays(user, ids, {
          first: addDays(quest.today, 1 - TALLY_DAYS),
          last: quest.today,
        }),
        readSums(user, ids),
      ]);
    }
    const tallies: Tally[] = rows.map(({ id, listId, text }) => ({
      id: SPELL_ID.parse(id),
      listId: PASSAGE_ID.parse(listId),
      text,
      days: days.get(id) ?? [],
      sum: sums.get(id) ?? "0",
    }));
    return {
      quest: { id: questId, name: quest.name },
      today: quest.today,
      tallies,
    };
  });
}

// Adds to, or sets, a tally's total on a date: the date must be one of the
// last TALLY_DAYS up to the quest's today, and the new total must fit a
// day.
async function writeTallyDay(
  user: UserId,
  questId: GrimoireId,
  change: {
    readonly id: SpellId;
    // The quest's today when undefined.
    readonly date?: LocalDate | undefined;
    readonly amount: string;
    readonly add: boolean;
  },
): Promise<TallyResult> {
  const result = await withAppErrors("writeTallyDay", () =>
    inTransaction(async (tx) => {
      const [tally] = await tx
        .select({ today: sql<string>`${GRIMOIRE_TODAY}::text` })
        .from(spells)
        .innerJoin(passages, eq(passages.id, spells.listId))
        .where(
          and(
            eq(spells.id, change.id),
            eq(spells.questId, questId),
            spellOpenTo(user),
            passageOpenTo(user),
            eq(passages.type, "tally"),
          ),
        )
        .for("update", { of: spells });
      if (tally === undefined) {
        return "missing";
      }
      const date = change.date ?? tally.today;
      if (date > tally.today || date < addDays(tally.today, 1 - TALLY_DAYS)) {
        return "out-of-range";
      }
      let total = sql`excluded.total`;
      if (change.add) {
        total = sql`${tallyDays.total} + excluded.total`;
      }
      const saved = await tx
        .insert(tallyDays)
        .values({
          questId,
          listItemId: change.id,
          localDate: date,
          total: change.amount,
        })
        .onConflictDoUpdate({
          target: [tallyDays.listItemId, tallyDays.localDate],
          set: { total },
          setWhere: sql`${tallyDayOpenTo(user)} and abs(${total}) < 1e12`,
        })
        .returning({ total: tallyDays.total });
      if (saved.length === 0) {
        return "too-large";
      }
      return "saved";
    }),
  );
  expireReads({ accounts: [user], quests: [questId] });
  return result;
}

// Adds amount to the tally's total on its quest's today.
function incrementTally(
  user: UserId,
  questId: GrimoireId,
  { id, amount }: { readonly id: SpellId; readonly amount: string },
): Promise<TallyResult> {
  return writeTallyDay(user, questId, { id, amount, add: true });
}

// Sets the tally's total on a date.
function setTallyDay(
  user: UserId,
  questId: GrimoireId,
  {
    id,
    date,
    total,
  }: {
    readonly id: SpellId;
    readonly date: LocalDate;
    readonly total: string;
  },
): Promise<TallyResult> {
  return writeTallyDay(user, questId, { id, date, amount: total, add: false });
}

export type { TallyResult };
export { incrementTally, readGrimoireTallies, setTallyDay };
