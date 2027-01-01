import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { SAVED_INSTANT, TASK_RECORD } from "@/domain/features/passages/task-record.ts";
import { SKIRMISH_ID } from "@/domain/features/skirmishes/skirmish.ts";
import { GOAL_ID, USER_ID, type UserId } from "@/domain/shared/ids.ts";
import { openGoal, savedInstant } from "@/server/features/experience/check-off-parts.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { TASK_COLUMNS } from "@/server/shared/db/goal-today.ts";
import type { PassageAddress } from "@/server/shared/db/goal-write-lock.ts";
import { orNull, readObject, readStatement } from "@/server/shared/db/read-rows.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";

const CHECK_OFF = z.object({
  id: z.guid(),
  userId: USER_ID,
  goalId: GOAL_ID,
  event: z.literal("checking-off"),
  source: z.string(),
  gainedAt: SAVED_INSTANT,
  recordedAt: SAVED_INSTANT,
  checkOffCadence: z.enum(CADENCES).nullable(),
  earnedGoalId: GOAL_ID.nullable(),
  earnedSource: z.string().nullable(),
  checkOffDay: z.iso.date().nullable(),
  recipients: z.array(USER_ID),
  gold: z.number().int().default(0),
  skirmishId: SKIRMISH_ID.nullable().default(null),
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
    added: z.array(TASK_RECORD),
  }),
  z.object({
    kind: z.literal("check"),
    before: TASK_RECORD,
    after: TASK_RECORD,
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

interface SavedChange {
  readonly version: number;
  /** Other people whose health or prizes this changed. */
  readonly affected?: readonly UserId[];
}

const SAVED_VERSION = {
  version: orNull(sql`passage.version`.mapWith(passages.version)),
} as const;

const SAVED_ROW: SQL = sql`${readObject({
  ...TASK_COLUMNS,
  createdAt: savedInstant(sql`${tasks.createdAt}`),
  movedAt: savedInstant(sql`${tasks.movedAt}`),
  recurringSince: savedInstant(sql`${tasks.recurringSince}`),
  scheduledSince: savedInstant(sql`${tasks.scheduledSince}`),
})}::jsonb`;

interface TaskStatement {
  readonly inverse?: {
    readonly kind: Inverse["kind"];
    readonly before?: SavedRow;
  };
  readonly parts: SQL;
}

async function saveTaskChange(
  tx: Transaction,
  user: UserId,
  { goalId, passageId }: PassageAddress,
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
    with open_goal as (${openGoal(user, goalId)}),
    ${parts},
    passage as (
      update passages
      set version = version + 1
      where id = ${passageId} and goal_id = (select id from open_goal)
        and exists (select from task)
      returning id, version
    )
    ${change}
    select ${columns} from open_goal left join passage on true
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
