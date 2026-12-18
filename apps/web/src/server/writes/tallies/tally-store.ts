// The tallies of a quest's tally lists and their totals on each date
// (src/shared/domain/tallies/tally.ts). Increments and day totals earn no experience, and
// stay outside a list's undo.

import { and, eq, sql } from "drizzle-orm";
import { inTransaction } from "@/server/infrastructure/db/client.ts";
import { GRIMOIRE_TODAY } from "@/server/infrastructure/db/grimoire-today.ts";
import {
  passageOpenTo,
  spellOpenTo,
  tallyDayOpenTo,
} from "@/server/infrastructure/db/owner-scope.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import {
  passages,
  spells,
} from "@/server/infrastructure/db/tables/passages.ts";
import { tallyDays } from "@/server/infrastructure/db/tables/tallies.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import type { SpellId } from "@/shared/domain/passages/spell.ts";
import { addDays, type LocalDate } from "@/shared/domain/streaks/streaks.ts";
import { TALLY_DAYS } from "@/shared/domain/tallies/tally.ts";

// What a change to a tally found: saved; no such tally open to the user;
// a date outside the last TALLY_DAYS up to the quest's today; or a total
// past what a day can hold.
type TallyResult = "saved" | "missing" | "out-of-range" | "too-large";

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
export { incrementTally, setTallyDay };
