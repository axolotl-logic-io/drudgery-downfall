import { and, count, eq, inArray, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { listOpenTo, questOpenTo } from "@/accounts/owner-scope.ts";
import { getDb } from "@/db/client.ts";
import { containsText } from "@/db/contains-text.ts";
import { databaseInstant, databaseNow } from "@/db/database-clock.ts";
import { listItems, lists } from "@/db/tables/lists.ts";
import { quests } from "@/db/tables/quests.ts";
import { tallyDays } from "@/db/tables/tallies.ts";
import { users } from "@/db/tables/users.ts";
import { zoteroReferences } from "@/db/tables/zotero.ts";
import { withAppErrors } from "@/errors/to-app-error.ts";
import { readEssaySummary } from "@/essays/essay-store.ts";
import { parseQuestId, type QuestId, type UserId } from "@/ids.ts";
import { type DateDistance, distance, isPast } from "@/lists/dates.ts";
import {
  ITEM_LIST_TYPE,
  type ItemListType,
  LIST_ID,
  LIST_TYPE,
  type ListId,
  type ListType,
} from "@/lists/list.ts";
import { LIST_ITEM_ID, type ListItemId } from "@/lists/list-item.ts";
import { checkedOffOnDate, dateInTimeZone } from "@/lists/quest-today.ts";
import { keepQuestsRead, keepQuestsReadToday } from "@/quests/quest-reads.ts";
import {
  SHARING_COLUMNS,
  type SharingRow,
  sharingOf,
} from "@/quests/quest-sharing.ts";
import type { LocalDate } from "@/streaks/streaks.ts";
import {
  type Repeats,
  taskSearchColumns,
  withTaskRepeats,
} from "@/tasks/task-search-details.ts";

const MAX_MATCHES = 200;
const QUEST_COLUMNS: typeof SHARING_COLUMNS & {
  readonly questId: typeof quests.id;
  readonly questName: typeof quests.name;
  readonly life: typeof quests.life;
} = {
  questId: quests.id,
  questName: quests.name,
  life: quests.life,
  ...SHARING_COLUMNS,
};
const QUEST_ORDER: readonly PgColumn[] = [
  quests.createdAt,
  quests.id,
  lists.position,
];

interface LibraryQuest {
  readonly id: QuestId;
  readonly name: string;
  readonly shared: boolean;
  readonly life: boolean;
}

interface LibraryList<Type extends ListType = ListType> {
  readonly id: ListId;
  readonly name: string;
  readonly type: Type;
}

interface LibraryPassage extends LibraryList {
  readonly quest: LibraryQuest;
  // Open tasks, upcoming prophecies, unburied references, essay words,
  // or all spells for Plain, Notes and Tallies.
  readonly size: number;
}

interface SpellMatch<Type extends ItemListType> {
  readonly type: Type;
  readonly id: ListItemId;
  readonly text: string;
  readonly list: LibraryList<Type>;
  readonly quest: LibraryQuest;
}

type LibrarySpell =
  | SpellMatch<"plain">
  | (SpellMatch<"task"> & {
      readonly done: boolean;
      readonly earlier: boolean;
      readonly number: number | null;
      readonly repeats: Repeats | undefined;
    })
  | (SpellMatch<"date"> & {
      readonly day: LocalDate | null;
      readonly past: boolean;
      readonly distance: DateDistance | undefined;
    })
  | (SpellMatch<"quick-note"> & { readonly createdAt: Date })
  | (SpellMatch<"tally"> & {
      readonly today: LocalDate;
      readonly dayTotal: string;
      readonly total: string;
    });

interface LibrarySearch {
  readonly passages: readonly LibraryPassage[];
  readonly spells: readonly LibrarySpell[];
}

function questOf(
  user: UserId,
  row: SharingRow & {
    readonly questId: string;
    readonly questName: string;
    readonly life: boolean;
  },
): LibraryQuest | undefined {
  const id = parseQuestId(row.questId);
  if (id === undefined) {
    return undefined;
  }
  return {
    id,
    name: row.questName,
    shared: sharingOf(user, row).kind !== "private",
    life: row.life,
  };
}

async function findPassages(
  user: UserId,
  query: string,
  now: Date,
): Promise<LibraryPassage[]> {
  const today = dateInTimeZone(databaseInstant(now), sql`${users.timeZone}`);
  const rows = await getDb()
    .select({
      ...QUEST_COLUMNS,
      id: lists.id,
      name: lists.name,
      type: lists.type,
      size: sql`case when ${lists.type} = 'zotero-collection' then (
        select count(*) from ${zoteroReferences}
        where ${zoteroReferences.listId} = ${lists.id} and not ${zoteroReferences.buried}
      ) else (
        select count(*) from ${listItems}
        where ${listItems.listId} = ${lists.id}
          and (${lists.type} <> 'task' or not ${checkedOffOnDate(today)})
          and (${lists.type} <> 'date' or ${listItems.day} is null or ${listItems.day} >= ${today})
      ) end`.mapWith(Number),
    })
    .from(lists)
    .innerJoin(quests, eq(quests.id, lists.questId))
    .innerJoin(users, eq(users.id, quests.userId))
    .where(and(listOpenTo(user), containsText(lists.name, query)))
    .orderBy(...QUEST_ORDER)
    .limit(MAX_MATCHES);

  const passages = rows.flatMap((row): LibraryPassage[] => {
    const quest = questOf(user, row);
    if (quest === undefined) {
      return [];
    }
    return [
      {
        id: LIST_ID.parse(row.id),
        name: row.name,
        type: LIST_TYPE.parse(row.type),
        quest,
        size: row.size,
      },
    ];
  });
  return Promise.all(
    passages.map(async (passage): Promise<LibraryPassage> => {
      if (passage.type !== "essay") {
        return passage;
      }
      const { words } = await readEssaySummary(
        user,
        passage.quest.id,
        passage.id,
      );
      return { ...passage, size: words };
    }),
  );
}

async function findSpells(
  user: UserId,
  query: string,
  now: Date,
): Promise<LibrarySpell[]> {
  const questDay = dateInTimeZone(databaseInstant(now), sql`${users.timeZone}`);
  const rows = await getDb()
    .select({
      ...QUEST_COLUMNS,
      id: listItems.id,
      text: listItems.text,
      listId: lists.id,
      listName: lists.name,
      type: lists.type,
      day: listItems.day,
      today: sql<string>`${questDay}::text`,
      ...taskSearchColumns(questDay),
      dayTotal: sql<string>`case when ${lists.type} = 'tally' then coalesce((
        select ${tallyDays.total} from ${tallyDays}
        where ${tallyDays.listItemId} = ${listItems.id}
          and ${tallyDays.questId} = ${listItems.questId}
          and ${tallyDays.localDate} = ${questDay}
      ), 0)::text else '0' end`,
      total: sql<string>`case when ${lists.type} = 'tally' then coalesce((
        select sum(${tallyDays.total}) from ${tallyDays}
        where ${tallyDays.listItemId} = ${listItems.id}
          and ${tallyDays.questId} = ${listItems.questId}
      ), 0)::text else '0' end`,
    })
    .from(listItems)
    .innerJoin(lists, eq(lists.id, listItems.listId))
    .innerJoin(quests, eq(quests.id, listItems.questId))
    .innerJoin(users, eq(users.id, quests.userId))
    .where(
      and(
        listOpenTo(user),
        inArray(lists.type, ITEM_LIST_TYPE.options),
        containsText(listItems.text, query),
      ),
    )
    .orderBy(...QUEST_ORDER, listItems.day, listItems.position, listItems.id)
    .limit(MAX_MATCHES);

  const found = await withTaskRepeats(
    user,
    now,
    rows.flatMap((row) => {
      const quest = questOf(user, row);
      if (quest === undefined) {
        return [];
      }
      return [
        { ...row, quest, recurring: row.type === "task" && row.recurring },
      ];
    }),
  );

  return found.map((row): LibrarySpell => {
    const {
      day,
      today,
      done,
      earlier,
      number,
      repeats,
      createdAt,
      total,
      dayTotal,
    } = row;
    const spell = {
      id: LIST_ITEM_ID.parse(row.id),
      text: row.text,
      quest: row.quest,
    };
    const list = { id: LIST_ID.parse(row.listId), name: row.listName };
    const type = ITEM_LIST_TYPE.parse(row.type);
    switch (type) {
      case "task":
        return {
          ...spell,
          type,
          list: { ...list, type },
          done,
          earlier,
          number,
          repeats,
        };
      case "quick-note":
        return { ...spell, type, list: { ...list, type }, createdAt };
      case "date": {
        let howFar: DateDistance | undefined;
        if (day !== null) {
          howFar = distance(day, today);
        }
        return {
          ...spell,
          type,
          list: { ...list, type },
          day,
          past: day !== null && isPast(day, today),
          distance: howFar,
        };
      }
      case "tally":
        return {
          ...spell,
          type,
          list: { ...list, type },
          today,
          dayTotal,
          total,
        };
      default:
        return { ...spell, type, list: { ...list, type } };
    }
  });
}

// Finds passage names and searchable spell text across the user's grimoires,
// with each set of matches in grimoire and passage order.
async function searchLibrary(
  user: UserId,
  query: string,
): Promise<LibrarySearch> {
  "use cache";
  const search = query.trim();
  if (search === "") {
    return { passages: [], spells: [] };
  }
  await keepQuestsReadToday(user);
  return withAppErrors("searchLibrary", async () => {
    const now = await databaseNow();
    const [passages, spells] = await Promise.all([
      findPassages(user, search, now),
      findSpells(user, search, now),
    ]);
    return { passages, spells };
  });
}

// Counts spells in the Active grimoires open to the user.
async function countLibrarySpells(user: UserId): Promise<number> {
  "use cache";
  await keepQuestsRead(user);
  return withAppErrors("count Library spells", async () => {
    const [row] = await getDb()
      .select({ count: count() })
      .from(listItems)
      .innerJoin(lists, eq(lists.id, listItems.listId))
      .innerJoin(quests, eq(quests.id, listItems.questId))
      .where(
        and(
          questOpenTo(user),
          eq(quests.status, "active"),
          inArray(lists.type, ITEM_LIST_TYPE.options),
        ),
      );
    return row?.count ?? 0;
  });
}

export type {
  LibraryList,
  LibraryPassage,
  LibraryQuest,
  LibrarySearch,
  LibrarySpell,
};
export { countLibrarySpells, searchLibrary };
