// A quest's folio: every list with what it holds, the lists pinned on its
// Overview, and its tallies.
//
// To read folios in a page's own statement, spread folioColumns(user) into a
// select from `quests` joined to the quest's owner as `users`, under a where
// clause with grimoireOpenTo(user), and pass each row to toFolio. The select
// can read one quest or many. To read the folios of some of a statement's
// quests, read them in a part of their own, as grimoire-index-reads.ts does,
// rather than in a case: Postgres plans for the work of a case on every row.
// jsonObject makes the columns one, which FOLIO_ROW parses. A task's check-off
// depends on the quest's date, so keep the read until the quest's next
// midnight.
import { type SQL, sql } from "drizzle-orm";
import type { Route } from "next";
import { z } from "zod";
import type { PassageSummary } from "@/components/features/passages/passage-summary.ts";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import {
  PASSAGE_ID,
  PASSAGE_KIND,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import {
  WORKS_CITED_ENTRY,
  ZOTERO_REFERENCE_ID,
} from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReferenceSummary } from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { outlineNode } from "@/server/features/essays/essay-nodes.ts";
import {
  nodesColumn,
  passagesColumn,
  referencesColumn,
  tasksColumn,
} from "@/server/features/grimoires/folio-columns.ts";
import {
  tallyColumn,
  toTallies,
} from "@/server/features/tallies/tally-reads.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { JSON_INSTANT } from "@/server/shared/db/one-statement.ts";
import { outlineNodes } from "@/server/shared/db/tables/essays.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  outlineBranch,
  outlineChildren,
  outlineSummary,
} from "@/util/features/essays/outline.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

interface Folio {
  readonly passages: PassageSummary[];
  // The pinned lists, in their pinned order.
  readonly pins: readonly PassagePin[];
  // Undefined when the quest has no tally list.
  readonly tallies: TallyGrimoire | undefined;
}

type Content = "nodes" | "passages" | "references" | "tallies" | "tasks";

// What the lists hold, each kind of content as one JSON column, and the
// quest's date.
type FolioColumns = Readonly<
  Record<Content, SQL<unknown>> & Record<"today", SQL<string>>
>;

const FOLIO_ROW = z.object({
  today: z.string(),
  passages: z.unknown(),
  tasks: z.unknown(),
  nodes: z.unknown(),
  references: z.unknown(),
  tallies: z.unknown(),
});

type FolioRow = Readonly<z.infer<typeof FOLIO_ROW>>;

const PASSAGES = z.array(
  z.object({
    id: PASSAGE_ID,
    name: z.string(),
    type: PASSAGE_KIND,
    position: z.number(),
    version: z.number(),
    pinnedPosition: z.number().nullable(),
    pinnedRow: z.number().nullable(),
  }),
);

const TASKS = z.array(
  z.object({
    listId: PASSAGE_ID,
    id: TASK_ID,
    text: z.string(),
    taskNumber: z.number().nullable(),
    checkedOff: z.boolean(),
    recurring: z.boolean(),
    cadence: z.enum(CADENCES),
    createdAt: JSON_INSTANT,
  }),
);

const NODES = z.array(
  z.object({
    essayId: PASSAGE_ID,
    id: z.string(),
    parentId: z.string().nullable(),
    kind: z.enum(outlineNodes.kind.enumValues),
    name: z.string().nullable(),
    content: z.string().nullable(),
  }),
);

const REFERENCES = z.array(
  z.object({
    listId: PASSAGE_ID,
    id: ZOTERO_REFERENCE_ID,
    entry: WORKS_CITED_ENTRY,
    buried: z.boolean(),
  }),
);

// The folio of a query's `quests` row, as the comment at the top of this file
// explains.
function folioColumns(user: UserId): FolioColumns {
  const today = dateInTimeZone(databaseInstant(), sql`${users.timeZone}`);
  return {
    today: sql<string>`${today}::text`,
    passages: passagesColumn(user),
    tasks: tasksColumn(user, today),
    nodes: nodesColumn(user),
    references: referencesColumn(user),
    tallies: tallyColumn(user, today),
  };
}

function byPassage<Row extends { readonly listId: PassageId }>(
  rows: readonly Row[],
): ReadonlyMap<PassageId, readonly Row[]> {
  return Map.groupBy(rows, ({ listId }) => listId);
}

function toTask({
  listId: _listId,
  ...task
}: z.infer<typeof TASKS>[number]): Task {
  return task;
}

function toReference({
  listId: _listId,
  ...reference
}: z.infer<typeof REFERENCES>[number]): ZoteroReferenceSummary {
  return reference;
}

// The folio that folioColumns read for a quest.
function toFolio(
  { id: questId, name }: { readonly id: GrimoireId; readonly name: string },
  row: FolioRow,
): Folio {
  const saved = PASSAGES.parse(row.passages);
  const items = byPassage(TASKS.parse(row.tasks));
  const references = byPassage(REFERENCES.parse(row.references));
  const nodes = Map.groupBy(NODES.parse(row.nodes), ({ essayId }) => essayId);
  const summaries = saved.map(
    ({ pinnedPosition: _place, pinnedRow: _row, ...list }): PassageSummary => {
      const href: Route = grimoirePath(questId, list.id);
      if (list.type === "essay") {
        const outline = (nodes.get(list.id) ?? []).map(outlineNode);
        const essay = outlineSummary(
          outlineBranch(outlineChildren(outline), null),
        );
        return { list, href, contents: [], essay };
      }
      if (list.type === "zotero-collection") {
        const zotero = (references.get(list.id) ?? []).map(toReference);
        return { list, href, contents: [], zotero };
      }
      return { list, href, contents: (items.get(list.id) ?? []).map(toTask) };
    },
  );
  const pins = saved
    .flatMap(({ id, pinnedPosition, pinnedRow }) => {
      if (pinnedPosition === null) {
        return [];
      }
      return [{ position: pinnedPosition, pin: { id, row: pinnedRow } }];
    })
    .sort((left, right) => left.position - right.position)
    .map(({ pin }) => pin);
  let tallies: TallyGrimoire | undefined;
  if (saved.some(({ type }) => type === "tally")) {
    tallies = {
      quest: { id: questId, name },
      today: row.today,
      tallies: toTallies(row.tallies),
    };
  }
  return { passages: summaries, pins, tallies };
}

export type { Folio, FolioRow };
export { FOLIO_ROW, folioColumns, toFolio };
