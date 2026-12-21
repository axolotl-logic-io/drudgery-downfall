import { and, eq, inArray, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { containsText } from "@/server/infrastructure/db/contains-text.ts";
import {
  databaseInstant,
  databaseNow,
} from "@/server/infrastructure/db/database-clock.ts";
import { keepGrimoiresReadToday } from "@/server/infrastructure/db/grimoire-read-cache.ts";
import {
  checkedOffOnDate,
  dateInTimeZone,
} from "@/server/infrastructure/db/grimoire-today.ts";
import { passageOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/infrastructure/db/tables/passages.ts";
import { tallyDays } from "@/server/infrastructure/db/tables/tallies.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { zoteroReferences } from "@/server/infrastructure/db/tables/zotero.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { readEssaySummary } from "@/server/reads/essays/essay-reads.ts";
import {
  SHARING_COLUMNS,
  type SharingRow,
  sharingOf,
} from "@/server/reads/grimoires/grimoire-sharing.ts";
import {
  type Repeats,
  taskSearchColumns,
  withTaskRepeats,
} from "@/server/reads/tasks/task-search-details.ts";
import type {
  GrimoireSearchGrimoire,
  GrimoireSearchListPassage,
  GrimoireSearchPassage,
} from "@/shared/contracts/grimoires/grimoire-search.ts";
import { parseGrimoireId, type UserId } from "@/shared/domain/ids.ts";
import {
  type DateDistance,
  distance,
  isPast,
} from "@/shared/domain/passages/dates.ts";
import {
  LIST_PASSAGE_KIND,
  type ListPassageKind,
  PASSAGE_ID,
  PASSAGE_KIND,
} from "@/shared/domain/passages/passage.ts";
import { TASK_ID, type TaskId } from "@/shared/domain/passages/task.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";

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

interface TaskMatch<Type extends ListPassageKind> {
  readonly type: Type;
  readonly id: TaskId;
  readonly text: string;
  readonly list: GrimoireSearchListPassage<Type>;
  readonly quest: GrimoireSearchGrimoire;
}

type GrimoireSearchTask =
  | TaskMatch<"plain">
  | (TaskMatch<"task"> & {
      readonly done: boolean;
      readonly earlier: boolean;
      readonly number: number | null;
      readonly repeats: Repeats | undefined;
    })
  | (TaskMatch<"date"> & {
      readonly day: LocalDate | null;
      readonly past: boolean;
      readonly distance: DateDistance | undefined;
    })
  | (TaskMatch<"quick-note"> & { readonly createdAt: Date })
  | (TaskMatch<"tally"> & {
      readonly today: LocalDate;
      readonly dayTotal: string;
      readonly total: string;
    });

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
  now: Date,
): Promise<GrimoireSearchPassage[]> {
  const today = dateInTimeZone(databaseInstant(now), sql`${users.timeZone}`);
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
          and (${passages.type} <> 'task' or not ${checkedOffOnDate(today)})
          and (${passages.type} <> 'date' or ${tasks.day} is null or ${tasks.day} >= ${today})
      ) end`.mapWith(Number),
    })
    .from(passages)
    .innerJoin(quests, eq(quests.id, passages.questId))
    .innerJoin(users, eq(users.id, quests.userId))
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
  return Promise.all(
    matches.map(async (passage): Promise<GrimoireSearchPassage> => {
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

async function findTasks(
  user: UserId,
  query: string,
  now: Date,
): Promise<GrimoireSearchTask[]> {
  const grimoireDay = dateInTimeZone(
    databaseInstant(now),
    sql`${users.timeZone}`,
  );
  const rows = await getDb()
    .select({
      ...GRIMOIRE_COLUMNS,
      id: tasks.id,
      text: tasks.text,
      listId: passages.id,
      passageName: passages.name,
      type: passages.type,
      day: tasks.day,
      today: sql<string>`${grimoireDay}::text`,
      ...taskSearchColumns(grimoireDay),
      dayTotal: sql<string>`case when ${passages.type} = 'tally' then coalesce((
        select ${tallyDays.total} from ${tallyDays}
        where ${tallyDays.listItemId} = ${tasks.id}
          and ${tallyDays.questId} = ${tasks.questId}
          and ${tallyDays.localDate} = ${grimoireDay}
      ), 0)::text else '0' end`,
      total: sql<string>`case when ${passages.type} = 'tally' then coalesce((
        select sum(${tallyDays.total}) from ${tallyDays}
        where ${tallyDays.listItemId} = ${tasks.id}
          and ${tallyDays.questId} = ${tasks.questId}
      ), 0)::text else '0' end`,
    })
    .from(tasks)
    .innerJoin(passages, eq(passages.id, tasks.listId))
    .innerJoin(quests, eq(quests.id, tasks.questId))
    .innerJoin(users, eq(users.id, quests.userId))
    .where(
      and(
        passageOpenTo(user),
        inArray(passages.type, LIST_PASSAGE_KIND.options),
        containsText(tasks.text, query),
      ),
    )
    .orderBy(...GRIMOIRE_ORDER, tasks.day, tasks.position, tasks.id)
    .limit(MAX_MATCHES);

  const found = await withTaskRepeats(
    user,
    now,
    rows.flatMap((row) => {
      const quest = grimoireOf(user, row);
      if (quest === undefined) {
        return [];
      }
      return [
        { ...row, quest, recurring: row.type === "task" && row.recurring },
      ];
    }),
  );

  return found.map((row): GrimoireSearchTask => {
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
    const task = {
      id: TASK_ID.parse(row.id),
      text: row.text,
      quest: row.quest,
    };
    const list = { id: PASSAGE_ID.parse(row.listId), name: row.passageName };
    const type = LIST_PASSAGE_KIND.parse(row.type);
    switch (type) {
      case "task":
        return {
          ...task,
          type,
          list: { ...list, type },
          done,
          earlier,
          number,
          repeats,
        };
      case "quick-note":
        return { ...task, type, list: { ...list, type }, createdAt };
      case "date": {
        let howFar: DateDistance | undefined;
        if (day !== null) {
          howFar = distance(day, today);
        }
        return {
          ...task,
          type,
          list: { ...list, type },
          day,
          past: day !== null && isPast(day, today),
          distance: howFar,
        };
      }
      case "tally":
        return {
          ...task,
          type,
          list: { ...list, type },
          today,
          dayTotal,
          total,
        };
      default:
        return { ...task, type, list: { ...list, type } };
    }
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
    const now = await databaseNow();
    const [matchingPassages, matchingTasks] = await Promise.all([
      findPassages(user, search, now),
      findTasks(user, search, now),
    ]);
    return { passages: matchingPassages, tasks: matchingTasks };
  });
}

export type { GrimoireSearch, GrimoireSearchTask };
export { searchGrimoires };
