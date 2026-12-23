// What a change to a list's items leaves behind: the list's next version,
// and the inverse that reverses the change
// (src/server/features/passages/passage-undo.ts).
import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import {
  SAVED_INSTANT,
  TASK_RECORD,
} from "@/domain/features/passages/task-record.ts";
import { GRIMOIRE_ID, USER_ID, type UserId } from "@/domain/shared/ids.ts";
import {
  openGrimoire,
  savedInstant,
} from "@/server/features/experience/check-off-parts.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/grimoire-today.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

const CHECK_OFF = z.object({
  id: z.guid(),
  userId: USER_ID,
  questId: GRIMOIRE_ID,
  event: z.literal("checking-off"),
  source: z.string(),
  gainedAt: SAVED_INSTANT,
  recordedAt: SAVED_INSTANT.optional(),
  checkOffCadence: z.enum(CADENCES).nullable().optional(),
  earnedQuestId: GRIMOIRE_ID.nullable().optional(),
  earnedSource: z.string().nullable().optional(),
  checkOffDay: z.iso.date().nullable().optional(),
  recipients: z.array(USER_ID).optional(),
});

const PASSAGE_INVERSE = z.object({
  kind: z.enum(["add", "edit", "split", "check", "remove"]),
  redo: z.literal(true).optional(),
  before: TASK_RECORD.optional(),
  after: TASK_RECORD.optional(),
  // The list items a split added after the item it split.
  added: z.array(TASK_RECORD).optional(),
  neighbour: TASK_ID.optional(),
  // The check-off an uncheck took back, and the one a check gave. An older
  // row has the task's newest check-off on both sides of the change.
  checkOff: CHECK_OFF.optional(),
  checkOffAfter: CHECK_OFF.optional(),
});

type Inverse = z.infer<typeof PASSAGE_INVERSE>;
type SavedRow = z.infer<typeof TASK_RECORD>;
type Recurrence = Pick<SavedRow, "recurring" | "cadence" | "recurringSince">;

function isSameCadence(a: Recurrence, b: Recurrence): boolean {
  return (
    a.recurring === b.recurring &&
    a.cadence === b.cadence &&
    a.recurringSince?.getTime() === b.recurringSince?.getTime()
  );
}

// The inverse that makes the change again once inverse has reversed it.
function flipped(inverse: Inverse): Inverse {
  let redo: Inverse["redo"];
  if (inverse.redo !== true) {
    redo = true;
  }
  return {
    ...inverse,
    redo,
    before: inverse.after,
    after: inverse.before,
    neighbour: undefined,
    checkOff: inverse.checkOffAfter,
    checkOffAfter: inverse.checkOff,
  };
}

// What a saved change leaves.
interface SavedChange {
  // The changed list's version.
  readonly version: number;
  // The people that a check-off heals now that Undo has given it back. They
  // may have left the quest, so expiring it can miss their reads.
  readonly healed?: readonly UserId[] | undefined;
}

// The list_items row that a part of one statement saves, as an inverse holds
// it (TASK_RECORD).
const SAVED_ROW: SQL = sql`jsonb_build_object(
  'id', ${tasks.id},
  'questId', ${tasks.questId},
  'listId', ${tasks.listId},
  'position', ${tasks.position},
  'text', ${tasks.text},
  'taskNumber', ${tasks.taskNumber},
  'checkedOff', ${CHECKED_OFF_NOW},
  'checkedOffOn', ${tasks.checkedOffOn},
  'recurring', ${tasks.recurring},
  'cadence', ${tasks.cadence},
  'createdAt', ${savedInstant(sql`${tasks.createdAt}`)},
  'movedAt', ${savedInstant(sql`${tasks.movedAt}`)},
  'recurringSince', ${savedInstant(sql`${tasks.recurringSince}`)}
)`;

interface TaskStatement {
  // What the inverse holds that is known before the change, such as the item
  // as it was.
  readonly inverse: Inverse;
  // The parts that make the change. They follow open_quest (openGrimoire).
  // The one named task answers a row when it changes the item, with the rest
  // of the inverse as saved.
  readonly parts: SQL;
}

// Changes one of the list's items in one statement, with the list's next
// version and the inverse. No part sees what another writes, so each takes it
// from the rows that the other returns. When task answers no row, this saves
// nothing: "missing" when the quest is no longer open to user, and otherwise
// "unchanged".
async function saveTaskChange(
  tx: Transaction,
  user: UserId,
  { questId, listId }: PassageAddress,
  { inverse, parts }: TaskStatement,
): Promise<SavedChange | "missing" | "unchanged"> {
  const { rows } = await tx.execute<{ version: number | null }>(sql`
    with open_quest as (${openGrimoire(user, questId)}),
    ${parts},
    passage as (
      update lists
      set version = version + 1
      where id = ${listId} and quest_id = (select id from open_quest)
        and exists (select from task)
      returning id, version
    ),
    change as (
      insert into list_changes (list_id, version, inverse)
      select
        passage.id,
        passage.version,
        ${JSON.stringify(inverse)}::jsonb || task.saved
      from passage cross join task
      returning version
    )
    select change.version from open_quest left join change on true
  `);
  const [row] = rows;
  if (row === undefined) {
    return "missing";
  }
  if (row.version === null) {
    return "unchanged";
  }
  return { version: row.version };
}

export type { Inverse, SavedChange, SavedRow };
export { flipped, isSameCadence, PASSAGE_INVERSE, SAVED_ROW, saveTaskChange };
