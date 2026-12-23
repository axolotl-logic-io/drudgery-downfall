import { type SQL, sql } from "drizzle-orm";
import type { WithSubquery } from "drizzle-orm/subquery";
import type { StartingPassage } from "@/domain/features/passages/passage.ts";
import type { Transaction } from "@/server/db/shared/client.ts";

const FIRST_TASK_NUMBER = 1;

interface StartingTask {
  // The place of its passage.
  readonly list: number;
  readonly position: number;
  readonly text: string;
  readonly number: number | null;
}

// The items of the starting passages, whose tasks have consecutive numbers.
function startingTasks(starting: readonly StartingPassage[]): StartingTask[] {
  let nextNumber = FIRST_TASK_NUMBER;
  return starting.flatMap(({ items = [], type }, list) =>
    items.map(({ text }, position) => {
      let number: number | null = null;
      if (type === "task") {
        number = nextNumber;
        nextNumber += 1;
      }
      return { list, position, text, number };
    }),
  );
}

// The next task number of a new quest with the starting passages.
function nextStartingTaskNumber(starting: readonly StartingPassage[]): number {
  const numbered = startingTasks(starting).filter(
    ({ number }) => number !== null,
  );
  return FIRST_TASK_NUMBER + numbered.length;
}

// The parts of a statement that give the new quest in its part named quest
// the starting lists and items, in order. They add nothing when that part is
// empty. The first list starts pinned. Starting items earn no experience.
function startingPassageParts(
  tx: Transaction,
  quest: string,
  starting: readonly StartingPassage[],
): [WithSubquery, WithSubquery] {
  const lists = starting.map(({ name, type }, position) => ({
    name,
    type,
    position,
  }));
  const questPart: SQL = sql`${sql.identifier(quest)}`;
  return [
    tx.$with("new_lists", {}).as(sql`
      insert into lists (quest_id, name, type, position, pinned_position)
      select ${questPart}.id, starting.name, starting.type, starting.position,
        case starting.position when 0 then 0 end
      from ${questPart}, jsonb_to_recordset(${JSON.stringify(lists)}::jsonb)
        as starting (name text, type text, position integer)
      returning id, quest_id, position
    `),
    tx.$with("new_items", {}).as(sql`
      insert into list_items (quest_id, list_id, position, text, task_number)
      select new_lists.quest_id, new_lists.id, starting.position,
        starting.text, starting.number
      from new_lists
      join jsonb_to_recordset(${JSON.stringify(startingTasks(starting))}::jsonb)
        as starting (list integer, position integer, text text, number integer)
        on starting.list = new_lists.position
    `),
  ];
}

export { nextStartingTaskNumber, startingPassageParts };
