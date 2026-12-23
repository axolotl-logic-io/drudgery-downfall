// Each kind of content a folio shows, as one JSON column of a query's
// `quests` row. folioColumns in passage-summary-reads.ts puts them together.
import { and, eq, isNull, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { checkedOffOnDate } from "@/server/shared/db/grimoire-today.ts";
import { jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  passageOpenTo,
  taskOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { zoteroReferences } from "@/server/shared/db/tables/zotero.ts";

function passagesColumn(user: UserId): SQL<unknown> {
  return jsonRows(
    new QueryBuilder()
      .select({
        id: passages.id,
        name: passages.name,
        type: passages.type,
        position: passages.position,
        version: passages.version,
        pinnedPosition: sql`${passages.pinnedPosition}`.as("pinnedPosition"),
        pinnedRow: sql`${passages.pinnedRow}`.as("pinnedRow"),
      })
      .from(passages)
      .where(and(eq(passages.questId, quests.id), passageOpenTo(user)))
      .orderBy(passages.position),
  );
}

// Each task is checked off or not on today, the quest's date.
function tasksColumn(user: UserId, today: SQL<string>): SQL<unknown> {
  return jsonRows(
    new QueryBuilder()
      .select({
        listId: sql`${tasks.listId}`.as("listId"),
        id: tasks.id,
        text: tasks.text,
        taskNumber: sql`${tasks.taskNumber}`.as("taskNumber"),
        checkedOff: checkedOffOnDate(today).as("checkedOff"),
        recurring: tasks.recurring,
        cadence: tasks.cadence,
        createdAt: sql`${tasks.createdAt}`.as("createdAt"),
      })
      .from(tasks)
      .where(and(eq(tasks.questId, quests.id), taskOpenTo(user)))
      .orderBy(tasks.position, tasks.id),
  );
}

function nodesColumn(user: UserId): SQL<unknown> {
  return jsonRows(
    new QueryBuilder()
      .select({
        essayId: sql`${outlineNodes.essayId}`.as("essayId"),
        id: outlineNodes.id,
        parentId: sql`${outlineNodes.parentId}`.as("parentId"),
        kind: outlineNodes.kind,
        name: outlineNodes.name,
        content: outlineNodes.content,
      })
      .from(passages)
      .innerJoin(outlineNodes, eq(outlineNodes.essayId, passages.id))
      .where(
        and(
          eq(passages.questId, quests.id),
          eq(passages.type, "essay"),
          passageOpenTo(user),
          isNull(outlineNodes.removal),
        ),
      )
      .orderBy(outlineNodes.position),
  );
}

function referencesColumn(user: UserId): SQL<unknown> {
  return jsonRows(
    new QueryBuilder()
      .select({
        listId: sql`${zoteroReferences.listId}`.as("listId"),
        id: zoteroReferences.id,
        entry: zoteroReferences.entry,
        buried: zoteroReferences.buried,
      })
      .from(zoteroReferences)
      .where(
        and(
          eq(zoteroReferences.questId, quests.id),
          zoteroReferenceOpenTo(user),
        ),
      )
      .orderBy(zoteroReferences.position, zoteroReferences.id),
  );
}

export { nodesColumn, passagesColumn, referencesColumn, tasksColumn };
