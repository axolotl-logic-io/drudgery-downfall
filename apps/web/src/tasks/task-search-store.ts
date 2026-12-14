// Finding tasks across the user's quests by text, or open tasks in Active
// quests when browsing Tasks Available.
import { and, asc, eq, not } from "drizzle-orm";
import {
  listItemOpenTo,
  listOpenTo,
  questOpenTo,
} from "@/accounts/owner-scope.ts";
import { getDb } from "@/db/client.ts";
import { containsText } from "@/db/contains-text.ts";
import { databaseNow } from "@/db/database-clock.ts";
import { listItems, lists } from "@/db/tables/lists.ts";
import { quests } from "@/db/tables/quests.ts";
import { withAppErrors } from "@/errors/to-app-error.ts";
import { parseQuestId, type QuestId, type UserId } from "@/ids.ts";
import { LIST_ID, type ListId } from "@/lists/list.ts";
import { LIST_ITEM_ID, type ListItemId } from "@/lists/list-item.ts";
import { CHECKED_OFF_NOW } from "@/lists/quest-today.ts";
import { keepQuestsReadToday } from "@/quests/quest-reads.ts";
import { SHARING_COLUMNS, sharingOf } from "@/quests/quest-sharing.ts";
import {
  type Repeats,
  taskSearchColumns,
  withTaskRepeats,
} from "./task-search-details.ts";

// The most tasks one search finds.
const MAX_FOUND_TASKS = 200;

// A task whose text holds the search, with its quest.
interface FoundTask {
  readonly id: ListItemId;
  readonly listId: ListId;
  readonly text: string;
  readonly quest: {
    readonly id: QuestId;
    readonly name: string;
    // Whether anyone but its owner is in it.
    readonly shared: boolean;
  };
  // Checked off now: a one-off task once checked off, a recurring one in
  // its day, week or month.
  readonly done: boolean;
  // A one-off task checked off before today.
  readonly earlier: boolean;
  // How often a recurring task repeats, and its run of periods done; a
  // one-off task has none.
  readonly repeats: Repeats | undefined;
}

// An empty search finds open tasks in Active quests. A text search finds
// tasks by case-insensitive match, with open and recent check-offs first.
async function searchTasks(
  user: UserId,
  search: string,
): Promise<readonly FoundTask[]> {
  "use cache";
  await keepQuestsReadToday(user);
  return await withAppErrors("searchTasks", async () => {
    let matches = and(eq(quests.status, "active"), not(CHECKED_OFF_NOW));
    if (search !== "") {
      matches = containsText(listItems.text, search);
    }
    const taskColumns = taskSearchColumns();
    const rows = await getDb()
      .select({
        id: listItems.id,
        listId: listItems.listId,
        text: listItems.text,
        ...taskColumns,
        questId: quests.id,
        questName: quests.name,
        ...SHARING_COLUMNS,
      })
      .from(listItems)
      .innerJoin(lists, eq(lists.id, listItems.listId))
      .innerJoin(quests, eq(quests.id, listItems.questId))
      .where(
        and(
          questOpenTo(user),
          listOpenTo(user),
          listItemOpenTo(user),
          eq(lists.type, "task"),
          matches,
        ),
      )
      .orderBy(
        asc(taskColumns.earlier),
        asc(CHECKED_OFF_NOW),
        asc(quests.createdAt),
        asc(quests.id),
        asc(lists.position),
        asc(listItems.position),
        asc(listItems.id),
      )
      .limit(MAX_FOUND_TASKS);
    const found = await withTaskRepeats(
      user,
      await databaseNow(),
      rows.flatMap(({ questId, questName, id, listId, ...row }) => {
        const parsed = parseQuestId(questId);
        if (parsed === undefined) {
          return [];
        }
        return [
          {
            id: LIST_ITEM_ID.parse(id),
            listId: LIST_ID.parse(listId),
            text: row.text,
            number: row.number,
            createdAt: row.createdAt,
            recurring: row.recurring,
            cadence: row.cadence,
            done: row.done,
            earlier: row.earlier,
            quest: {
              id: parsed,
              name: questName,
              shared: sharingOf(user, row).kind !== "private",
            },
          },
        ];
      }),
    );
    return found.map(({ id, listId, text, quest, done, earlier, repeats }) => ({
      id,
      listId,
      text,
      quest,
      done,
      earlier,
      repeats,
    }));
  });
}

export type { FoundTask };
export { searchTasks };
