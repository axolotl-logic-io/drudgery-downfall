// What a change to a passage's tasks leaves behind: the passage's next version,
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
import { TASK_COLUMNS } from "@/server/shared/db/grimoire-today.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import {
  orNull,
  readObject,
  readStatement,
} from "@/server/shared/db/read-rows.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

// An events row as an inverse stores it.
const CHECK_OFF = z.object({
  id: z.guid(),
  userId: USER_ID,
  grimoireId: GRIMOIRE_ID,
  event: z.literal("checking-off"),
  source: z.string(),
  gainedAt: SAVED_INSTANT,
  recordedAt: SAVED_INSTANT,
  checkOffCadence: z.enum(CADENCES).nullable(),
  earnedGrimoireId: GRIMOIRE_ID.nullable(),
  earnedSource: z.string().nullable(),
  checkOffDay: z.iso.date().nullable(),
  recipients: z.array(USER_ID),
});

const PASSAGE_INVERSE = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("add"), after: TASK_RECORD }),
  z.object({
    kind: z.literal("edit"),
    before: TASK_RECORD,
    after: TASK_RECORD,
  }),
  z.object({
    kind: z.literal("split"),
    before: TASK_RECORD,
    after: TASK_RECORD,
    // The tasks the split added after the task it split.
    added: z.array(TASK_RECORD),
  }),
  z.object({
    kind: z.literal("check"),
    before: TASK_RECORD,
    after: TASK_RECORD,
    // The check-off an uncheck took back, and the one a check gave.
    checkOff: CHECK_OFF.optional(),
    checkOffAfter: CHECK_OFF.optional(),
  }),
  z.object({
    kind: z.literal("remove"),
    before: TASK_RECORD,
    neighbour: TASK_ID.optional(),
  }),
]);

type Inverse = z.infer<typeof PASSAGE_INVERSE>;
type SavedRow = z.infer<typeof TASK_RECORD>;
type InverseOf<Kind extends Inverse["kind"]> = Extract<Inverse, { kind: Kind }>;

// What a saved change leaves.
interface SavedChange {
  // The changed passage's version.
  readonly version: number;
  // The people that a check-off heals now that Undo has given it back. They may
  // have left the grimoire, so expiring it can miss their reads.
  readonly healed?: readonly UserId[] | undefined;
}

// The version in the part named passage, if that part changed the passage.
const SAVED_VERSION = {
  version: orNull(sql`passage.version`.mapWith(passages.version)),
} as const;

// The tasks row that a part of one statement saves, as an inverse holds
// it: every column, and each time as savedInstant writes it.
const SAVED_ROW: SQL = sql`${readObject({
  ...TASK_COLUMNS,
  createdAt: savedInstant(sql`${tasks.createdAt}`),
  movedAt: savedInstant(sql`${tasks.movedAt}`),
  recurringSince: savedInstant(sql`${tasks.recurringSince}`),
})}::jsonb`;

interface TaskStatement {
  // What the inverse holds that is known before the change: its kind, and the
  // task as it was. None for an Undo, which can't be undone.
  readonly inverse?: {
    readonly kind: Inverse["kind"];
    readonly before?: SavedRow;
  };
  // The parts that make the change. They follow open_grimoire (openGrimoire).
  // The one named task answers a row when it changes the task, with the rest of
  // the inverse, if any, as saved.
  readonly parts: SQL;
}

// Changes one of the passage's tasks in one statement, with the passage's next
// version and any inverse. No part sees what another writes, so each takes it
// from the rows that the other returns. When task answers no row, this saves
// nothing: "missing" when the grimoire is no longer open to user, and otherwise
// "unchanged".
async function saveTaskChange(
  tx: Transaction,
  user: UserId,
  { grimoireId, passageId }: PassageAddress,
  { inverse, parts }: TaskStatement,
): Promise<SavedChange | "missing" | "unchanged"> {
  let change = sql``;
  if (inverse !== undefined) {
    change = sql`,
      change as (
        insert into passage_changes (passage_id, version, inverse)
        select
          passage.id,
          passage.version,
          ${JSON.stringify(inverse)}::jsonb || task.saved
        from passage cross join task
      )
    `;
  }
  const [row] = await readStatement(
    tx,
    SAVED_VERSION,
    (columns) => sql`
    with open_grimoire as (${openGrimoire(user, grimoireId)}),
    ${parts},
    passage as (
      update passages
      set version = version + 1
      where id = ${passageId} and grimoire_id = (select id from open_grimoire)
        and exists (select from task)
      returning id, version
    )
    ${change}
    select ${columns} from open_grimoire left join passage on true
  `,
  );
  if (row === undefined) {
    return "missing";
  }
  if (row.version === null) {
    return "unchanged";
  }
  return { version: row.version };
}

export type { Inverse, InverseOf, SavedChange, SavedRow };
export { PASSAGE_INVERSE, SAVED_ROW, SAVED_VERSION, saveTaskChange };
