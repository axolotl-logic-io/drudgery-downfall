import { and, eq, inArray, not, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type {
  GrimoireSearchGrimoire,
  GrimoireSearchPassage,
} from "@/domain/grimoires/grimoire-search.ts";
import type { UserId } from "@/domain/ids.ts";
import {
  LIST_PASSAGE_KIND,
  type ListPassageKind,
  PASSAGE_ID,
  PASSAGE_KIND,
  type PassageId,
} from "@/domain/passages/passage.ts";
import { TASK_ID, type TaskId } from "@/domain/passages/task.ts";
import { readEssaySummaries } from "@/server/db/features/essays/essay-summary-reads.ts";
import { containsText } from "@/server/db/features/grimoires/contains-text.ts";
import {
  SHARING_COLUMNS,
  type SharingRow,
  sharingOf,
} from "@/server/db/features/grimoires/grimoire-sharing.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { keepGrimoiresReadToday } from "@/server/db/shared/grimoire-read-cache.ts";
import { CHECKED_OFF_NOW } from "@/server/db/shared/grimoire-today.ts";
import { passageOpenTo } from "@/server/db/shared/owner-scope.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/db/tables/passages.ts";
import { zoteroReferences } from "@/server/db/tables/zotero.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

const MAX_MATCHES = 200;
const GRIMOIRE_COLUMNS: typeof SHARING_COLUMNS & {
  readonly questId: typeof quests.id;
  readonly grimoireName: typeof quests.name;
  readonly life: typeof quests.life;
} = {
  questId: quests.id,
  grimoireName: quests.name,
  life: quests.life,
  ...SHARING_COLUMNS,
};
const GRIMOIRE_ORDER: readonly PgColumn[] = [
  quests.createdAt,
  quests.id,
  passages.position,
];

// A task or tally whose text matches, and where it is. Its passage shows it
// with the contents that the passage's own read gives.
interface GrimoireSearchTask {
  readonly id: TaskId;
  readonly listId: PassageId;
  readonly type: ListPassageKind;
  readonly quest: GrimoireSearchGrimoire;
}

interface GrimoireSearch {
  readonly passages: readonly GrimoireSearchPassage[];
  readonly tasks: readonly GrimoireSearchTask[];
}

function grimoireOf(
  user: UserId,
  row: SharingRow & {
    readonly questId: string;
    readonly grimoireName: string;
    readonly life: boolean;
  },
): GrimoireSearchGrimoire | undefined {
  const id = parseGrimoireId(row.questId);
  if (id === undefined) {
    return undefined;
  }
  return {
    id,
    name: row.grimoireName,
    shared: sharingOf(user, row).kind !== "private",
    life: row.life,
  };
}

async function findPassages(
  user: UserId,
  query: string,
): Promise<GrimoireSearchPassage[]> {
  const rows = await getDb()
    .select({
      ...GRIMOIRE_COLUMNS,
      id: passages.id,
      name: passages.name,
      type: passages.type,
      size: sql`case when ${passages.type} = 'zotero-collection' then (
        select count(*) from ${zoteroReferences}
        where ${zoteroReferences.listId} = ${passages.id} and not ${zoteroReferences.buried}
      ) else (
        select count(*) from ${tasks}
        where ${tasks.listId} = ${passages.id}
          and (${passages.type} <> 'task' or ${not(CHECKED_OFF_NOW)})
      ) end`.mapWith(Number),
    })
    .from(passages)
    .innerJoin(quests, eq(quests.id, passages.questId))
    .where(and(passageOpenTo(user), containsText(passages.name, query)))
    .orderBy(...GRIMOIRE_ORDER)
    .limit(MAX_MATCHES);

  const matches = rows.flatMap((row): GrimoireSearchPassage[] => {
    const quest = grimoireOf(user, row);
    if (quest === undefined) {
      return [];
    }
    return [
      {
        id: PASSAGE_ID.parse(row.id),
        name: row.name,
        type: PASSAGE_KIND.parse(row.type),
        quest,
        size: row.size,
      },
    ];
  });
  const essayGrimoires = new Set(
    matches.flatMap(({ type, quest }) => {
      if (type !== "essay") {
        return [];
      }
      return [quest.id];
    }),
  );
  const summaries = new Map(
    await Promise.all(
      Array.from(
        essayGrimoires,
        async (id) => [id, await readEssaySummaries(user, id)] as const,
      ),
    ),
  );
  return matches.map((passage) => {
    if (passage.type !== "essay") {
      return passage;
    }
    const summary = summaries.get(passage.quest.id)?.get(passage.id);
    return { ...passage, size: summary?.words ?? 0 };
  });
}

async function findTasks(
  user: UserId,
  query: string,
): Promise<GrimoireSearchTask[]> {
  const rows = await getDb()
    .select({
      ...GRIMOIRE_COLUMNS,
      id: tasks.id,
      listId: passages.id,
      type: passages.type,
    })
    .from(tasks)
    .innerJoin(passages, eq(passages.id, tasks.listId))
    .innerJoin(quests, eq(quests.id, tasks.questId))
    .where(
      and(
        passageOpenTo(user),
        inArray(passages.type, LIST_PASSAGE_KIND.options),
        containsText(tasks.text, query),
      ),
    )
    .orderBy(...GRIMOIRE_ORDER, tasks.position, tasks.id)
    .limit(MAX_MATCHES);
  return rows.flatMap((row): GrimoireSearchTask[] => {
    const quest = grimoireOf(user, row);
    if (quest === undefined) {
      return [];
    }
    return [
      {
        id: TASK_ID.parse(row.id),
        listId: PASSAGE_ID.parse(row.listId),
        type: LIST_PASSAGE_KIND.parse(row.type),
        quest,
      },
    ];
  });
}

// Finds passage names and searchable task text across the user's grimoires,
// with each set of matches in grimoire and passage order.
async function searchGrimoires(
  user: UserId,
  query: string,
): Promise<GrimoireSearch> {
  "use cache";
  const search = query.trim();
  if (search === "") {
    return { passages: [], tasks: [] };
  }
  await keepGrimoiresReadToday(user);
  return withAppErrors("searchGrimoires", async () => {
    const [matchingPassages, matchingTasks] = await Promise.all([
      findPassages(user, search),
      findTasks(user, search),
    ]);
    return { passages: matchingPassages, tasks: matchingTasks };
  });
}

export type { GrimoireSearch };
export { searchGrimoires };
