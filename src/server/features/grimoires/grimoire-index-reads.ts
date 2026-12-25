// What the Grimoires page shows without a search, in one statement: each
// grimoire open to the user, their pins with each pinned grimoire's folio, and
// their invitations.
import { and, desc, eq, isNotNull, not, type SQL, sql } from "drizzle-orm";
import { alias, QueryBuilder } from "drizzle-orm/pg-core";
import { DEFAULT_TIME_ZONE } from "@/constants/features/accounts/accounts.ts";
import type { GrimoireEntry } from "@/domain/features/grimoires/grimoire-entry.ts";
import type { GrimoirePin } from "@/domain/features/grimoires/grimoire-pin.ts";
import type { PendingGrimoire } from "@/domain/features/grimoires/membership.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  type FolioRow,
  folioColumn,
} from "@/server/features/grimoires/folio-columns.ts";
import {
  type Folio,
  toFolio,
} from "@/server/features/grimoires/folio-reads.ts";
import {
  lastActive,
  OUTER_GRIMOIRE,
} from "@/server/features/grimoires/grimoire-activity.ts";
import {
  GRIMOIRE_FIELDS,
  toGrimoire,
} from "@/server/features/grimoires/grimoire-reads.ts";
import { SHARING_COLUMNS } from "@/server/features/grimoires/grimoire-sharing.ts";
import {
  type PendingRows,
  pendingColumn,
  toPendingGrimoires,
} from "@/server/features/grimoires/pending-invitation-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import {
  keepReadToday,
  secondsToMidnight,
} from "@/server/shared/db/grimoire-read-cache.ts";
import {
  checkedOffOnDate,
  dateInTimeZone,
} from "@/server/shared/db/grimoire-today.ts";
import {
  grimoireOpenTo,
  passageOpenTo,
  taskOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { readWhen } from "@/server/shared/db/read-rows.ts";
import { grimoirePins } from "@/server/shared/db/tables/grimoire-pins.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface IndexRow {
  // Null in the only row of a user with no open grimoire.
  readonly grimoire:
    | (Parameters<typeof toGrimoire>[1] & {
        readonly lastActive: Date;
        readonly openTasks: number;
        readonly passageCount: number;
        readonly secondsLeft: number;
      })
    | null;
  readonly pin: {
    readonly position: number;
    readonly row: number | null;
    readonly shownPassageIds: readonly PassageId[] | null;
    readonly folio: FolioRow;
  } | null;
  readonly timeZone: string;
  // The user's invitations, in the first row only.
  readonly pending: PendingRows | null;
}

interface PinnedGrimoire {
  readonly pin: GrimoirePin;
  readonly folio: Folio;
}

interface GrimoireIndex {
  // Every grimoire open to the user, newest activity first.
  readonly entries: readonly GrimoireEntry[];
  // The user's time zone, for dates that are theirs rather than a grimoire's.
  readonly timeZone: string;
  // The user's pins of grimoires that aren't deleted, in order.
  readonly pinned: readonly PinnedGrimoire[];
  // The grimoires the user is invited to, newest invitation first.
  readonly pending: readonly PendingGrimoire[];
}

// The tasks not checked off on the grimoire's date.
function countOpenTasks(user: UserId): SQL<number> {
  const today = dateInTimeZone(databaseInstant(), sql`${users.timeZone}`);
  const open = getDb()
    .select({ count: sql`count(*)` })
    .from(tasks)
    .innerJoin(passages, eq(passages.id, tasks.passageId))
    .where(
      and(
        sql`${tasks.grimoireId} = ${OUTER_GRIMOIRE}`,
        taskOpenTo(user),
        passageOpenTo(user),
        eq(passages.type, "task"),
        not(checkedOffOnDate(today)),
      ),
    );
  return sql`(${open})`.mapWith(Number);
}

function countPassages(user: UserId): SQL<number> {
  const count = getDb()
    .select({ count: sql`count(*)` })
    .from(passages)
    .where(
      and(sql`${passages.grimoireId} = ${OUTER_GRIMOIRE}`, passageOpenTo(user)),
    );
  return sql`(${count})`.mapWith(Number);
}

// A pin's own choice of passages, without those that have left the grimoire.
const SHOWN_PASSAGE_IDS: SQL<PassageId[] | null> = readWhen(
  isNotNull(grimoirePins.shownPassageIds),
  sql<PassageId[]>`to_json(array(${new QueryBuilder()
    .select({ id: passages.id })
    .from(passages)
    .innerJoin(
      sql`unnest(${grimoirePins.shownPassageIds}) with ordinality as selected(id, position)`,
      eq(passages.id, sql`selected.id`),
    )
    .where(eq(passages.grimoireId, grimoirePins.grimoireId))
    .orderBy(sql`selected.position`)
    .getSQL()}))`,
);

// The rows start from the reader, so a user with no open grimoire still gets
// one row, with their invitations. Deleted grimoires keep their saved pins and
// reappear if restored.
async function readIndexRows(user: UserId): Promise<IndexRow[]> {
  const db = getDb();
  const readers = alias(users, "readers");
  const pinned = db.$with("pinned").as(
    db
      .select({
        grimoireId: sql`${grimoires.id}`.as("pinned_grimoire_id"),
        position: grimoirePins.position,
        row: grimoirePins.row,
        shownPassageIds: SHOWN_PASSAGE_IDS.as("shown_passage_ids"),
        folio: folioColumn(user).as("folio"),
      })
      .from(grimoirePins)
      .innerJoin(grimoires, eq(grimoires.id, grimoirePins.grimoireId))
      .innerJoin(users, eq(users.id, grimoires.userId))
      .where(
        and(
          eq(grimoirePins.userId, user),
          eq(grimoires.status, "active"),
          grimoireOpenTo(user),
        ),
      ),
  );
  return await db
    .with(pinned)
    .select({
      grimoire: {
        grimoireId: grimoires.id,
        ...GRIMOIRE_FIELDS,
        ...SHARING_COLUMNS,
        lastActive: lastActive(user).as("last_active"),
        openTasks: countOpenTasks(user),
        passageCount: countPassages(user),
        secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
      },
      pin: {
        position: pinned.position,
        row: pinned.row,
        shownPassageIds: pinned.shownPassageIds,
        folio: pinned.folio,
      },
      timeZone: readers.timeZone,
      pending: pendingColumn(user),
    })
    .from(readers)
    .leftJoin(grimoires, grimoireOpenTo(user))
    .leftJoin(users, eq(users.id, grimoires.userId))
    .leftJoin(pinned, eq(pinned.grimoireId, grimoires.id))
    .where(eq(readers.id, user))
    .orderBy(sql`last_active desc`, desc(grimoires.id));
}

function toPinned(
  grimoire: { readonly id: GrimoireId; readonly name: string },
  { pin }: IndexRow,
): { readonly position: number; readonly pinned: PinnedGrimoire }[] {
  if (pin === null) {
    return [];
  }
  return [
    {
      position: pin.position,
      pinned: {
        pin: {
          id: grimoire.id,
          row: pin.row,
          shownPassageIds: pin.shownPassageIds,
        },
        folio: toFolio(grimoire.id, pin.folio),
      },
    },
  ];
}

async function readGrimoireIndex(user: UserId): Promise<GrimoireIndex> {
  "use cache";
  return await withAppErrors("readGrimoireIndex", async () => {
    const rows = await readIndexRows(user);
    const pending = toPendingGrimoires(rows);
    const found = rows.flatMap((row) => {
      if (row.grimoire === null) {
        return [];
      }
      const { lastActive: active, openTasks, passageCount } = row.grimoire;
      const grimoire = toGrimoire(user, row.grimoire);
      return [
        {
          entry: { grimoire, lastActive: active, openTasks, passageCount },
          secondsLeft: row.grimoire.secondsLeft,
          pinned: toPinned(grimoire, row),
        },
      ];
    });
    keepReadToday(
      user,
      found.map(({ entry, secondsLeft }) => ({
        id: entry.grimoire.id,
        secondsLeft,
      })),
      pending.map(({ grimoireId }) => grimoireId),
    );
    return {
      entries: found.map(({ entry }) => entry),
      pinned: found
        .flatMap(({ pinned }) => pinned)
        .toSorted((left, right) => left.position - right.position)
        .map(({ pinned }) => pinned),
      pending,
      // Every row has it. Only an account that is gone has no row.
      timeZone: rows[0]?.timeZone ?? DEFAULT_TIME_ZONE,
    };
  });
}

export { readGrimoireIndex };
