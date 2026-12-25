// What a grimoire's folio reads, as one field of a query on `grimoires`.
//
// Select folioColumn(user) from `grimoires` joined to the grimoire's owner as
// `users`, under a where clause with grimoireOpenTo(user), and pass each row's
// value to toFolio in folio-reads.ts. The select can read one grimoire or many.
// To read the folios of some of a statement's grimoires, read them in a part of
// their own, as grimoire-index-reads.ts does, rather than in a case: Postgres
// plans for the work of a case on every row. A task's check-off depends on the
// grimoire's date, so keep the read until the grimoire's next midnight.

import { and, eq, isNull, type SQL, sql } from "drizzle-orm";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Tally } from "@/domain/features/tallies/tally.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { NODE_FIELDS } from "@/server/features/essays/essay-nodes.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { TASK_FIELDS } from "@/server/features/passages/task-reads.ts";
import { tallyColumn } from "@/server/features/tallies/tally-reads.ts";
import { REFERENCE_SUMMARY_FIELDS } from "@/server/features/zotero/zotero-passage-reads.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import {
  checkedOffOnDate,
  dateInTimeZone,
} from "@/server/shared/db/grimoire-today.ts";
import {
  passageOpenTo,
  taskOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import {
  type Row,
  readObject,
  readRows,
} from "@/server/shared/db/read-rows.ts";
import { outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { zoteroReferences } from "@/server/shared/db/tables/zotero.ts";

const FOLIO_PASSAGE_FIELDS = {
  ...PASSAGE_FIELDS,
  pinnedPosition: passages.pinnedPosition,
  pinnedRow: passages.pinnedRow,
} as const;

const FOLIO_NODE_FIELDS = {
  ...NODE_FIELDS,
  passageId: outlineNodes.essayId,
} as const;

const FOLIO_REFERENCE_FIELDS = {
  ...REFERENCE_SUMMARY_FIELDS,
  passageId: zoteroReferences.passageId,
} as const;

// What the passages hold, each kind of content apart, and the grimoire's date.
interface FolioRow {
  readonly today: LocalDate;
  readonly passages: readonly Row<typeof FOLIO_PASSAGE_FIELDS>[];
  readonly tasks: readonly (Task &
    Pick<typeof tasks.$inferSelect, "passageId">)[];
  readonly nodes: readonly Row<typeof FOLIO_NODE_FIELDS>[];
  readonly references: readonly Row<typeof FOLIO_REFERENCE_FIELDS>[];
  readonly tallies: readonly Tally[];
}

function passagesColumn(user: UserId): SQL<FolioRow["passages"]> {
  return readRows(FOLIO_PASSAGE_FIELDS, (select) =>
    select
      .from(passages)
      .where(and(eq(passages.grimoireId, grimoires.id), passageOpenTo(user)))
      .orderBy(passages.position),
  );
}

// Each task is checked off or not on today, the grimoire's date.
function tasksColumn(user: UserId, today: SQL<string>): SQL<FolioRow["tasks"]> {
  return readRows(
    {
      ...TASK_FIELDS,
      passageId: tasks.passageId,
      checkedOff: checkedOffOnDate(today),
    },
    (select) =>
      select
        .from(tasks)
        .where(and(eq(tasks.grimoireId, grimoires.id), taskOpenTo(user)))
        .orderBy(tasks.position, tasks.id),
  );
}

function nodesColumn(user: UserId): SQL<FolioRow["nodes"]> {
  return readRows(FOLIO_NODE_FIELDS, (select) =>
    select
      .from(passages)
      .innerJoin(outlineNodes, eq(outlineNodes.essayId, passages.id))
      .where(
        and(
          eq(passages.grimoireId, grimoires.id),
          eq(passages.type, "essay"),
          passageOpenTo(user),
          isNull(outlineNodes.removal),
        ),
      )
      .orderBy(outlineNodes.position),
  );
}

function referencesColumn(user: UserId): SQL<FolioRow["references"]> {
  return readRows(FOLIO_REFERENCE_FIELDS, (select) =>
    select
      .from(zoteroReferences)
      .where(
        and(
          eq(zoteroReferences.grimoireId, grimoires.id),
          zoteroReferenceOpenTo(user),
        ),
      )
      .orderBy(zoteroReferences.position, zoteroReferences.id),
  );
}

// The folio of a query's `grimoires` row, as the comment at the top of this file
// explains.
function folioColumn(user: UserId): SQL<FolioRow> {
  const today = dateInTimeZone(databaseInstant(), sql`${users.timeZone}`);
  return readObject({
    today: sql<string>`${today}::text`,
    passages: passagesColumn(user),
    tasks: tasksColumn(user, today),
    nodes: nodesColumn(user),
    references: referencesColumn(user),
    tallies: tallyColumn(user, today),
  });
}

export type { FolioRow };
export { folioColumn };
