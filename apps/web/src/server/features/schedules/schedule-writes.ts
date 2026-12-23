// Adds, changes and removes a passage's schedules. Everyone a passage is
// open to may change its schedules.

import { and, eq, type SQL, sql } from "drizzle-orm";
import type {
  PassageSchedule,
  ScheduleRequest,
} from "@/domain/features/schedules/passage-schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { PASSAGE_SCHEDULE_FIELDS } from "@/server/features/schedules/passage-schedule-reads.ts";
import {
  lockGrimoires,
  type PassageAddress,
} from "@/server/shared/db/grimoire-write-lock.ts";
import { passageOpenTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import {
  type Row,
  readRowsSql,
  readStatement,
} from "@/server/shared/db/read-rows.ts";
import {
  passageSchedules,
  passages,
} from "@/server/shared/db/tables/passages.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

// What a change answers: whether it changed a schedule, and the passage's
// schedules after it, in start-time order. It reads the statement's parts
// named changed and schedule.
const CHANGED_FIELDS = {
  saved: sql<boolean>`exists (select from changed)`,
  schedules: readRowsSql(
    PASSAGE_SCHEDULE_FIELDS,
    (columns) => sql`
      select ${columns} from schedule as ${passageSchedules}
      order by ${passageSchedules.startMinute}, ${passageSchedules.createdAt},
               ${passageSchedules.id}
    `,
  ),
} as const;

// Runs change once the passage's quest is locked, then answers with the
// passage's schedules, or undefined when the passage or the schedule
// isn't open to user. The change reads the passage's id from the part named
// passage, and returns the schedule it saved or removed. No part sees what
// another writes, so the answer puts the saved schedule beside the others.
async function changeSchedules(
  name: string,
  user: UserId,
  { questId, listId }: PassageAddress,
  {
    change,
    removes = false,
  }: { readonly change: SQL; readonly removes?: boolean },
): Promise<readonly PassageSchedule[] | undefined> {
  const saved = await writeTransaction(
    name,
    async (tx): Promise<Row<typeof CHANGED_FIELDS> | undefined> => {
      if ((await lockGrimoires(tx, user, [questId])) === "missing") {
        return undefined;
      }
      const passage = tx
        .select({ id: passages.id })
        .from(passages)
        .where(
          and(
            eq(passages.questId, questId),
            eq(passages.id, listId),
            passageOpenTo(user),
          ),
        );
      const [row] = await readStatement(
        tx,
        CHANGED_FIELDS,
        (columns) => sql`
        with passage as (${passage}),
        changed as (${change} returning passage_schedules.*),
        schedule as (
          select * from changed where not ${removes}::boolean
          union all
          select * from passage_schedules
          where list_id = (select id from passage)
            and id not in (select id from changed)
        )
        select ${columns}
      `,
      );
      return row;
    },
  );
  if (saved?.saved !== true) {
    return undefined;
  }
  expireReads({ quests: [questId] });
  return saved.schedules;
}

// Adds a schedule to the passage, or, with an id, changes that one of its
// schedules.
function savePassageSchedule(
  user: UserId,
  passage: PassageAddress,
  { days, startMinute, endMinute, color }: ScheduleRequest,
  id?: string,
): Promise<readonly PassageSchedule[] | undefined> {
  const fields = sql`${sql.param(days)}::integer[], ${startMinute}::integer,
    ${endMinute}::integer, ${color}::integer`;
  const change =
    id === undefined
      ? sql`
    insert into passage_schedules
      (list_id, days, start_minute, end_minute, color)
    select id, ${fields} from passage
  `
      : sql`
      update passage_schedules
      set (days, start_minute, end_minute, color) = row(${fields})
      where id = ${id} and list_id = (select id from passage)
    `;
  return changeSchedules("savePassageSchedule", user, passage, { change });
}

function removePassageSchedule(
  user: UserId,
  passage: PassageAddress,
  id: string,
): Promise<readonly PassageSchedule[] | undefined> {
  return changeSchedules("removePassageSchedule", user, passage, {
    change: sql`
      delete from passage_schedules
      where id = ${id} and list_id = (select id from passage)
    `,
    removes: true,
  });
}

export { removePassageSchedule, savePassageSchedule };
