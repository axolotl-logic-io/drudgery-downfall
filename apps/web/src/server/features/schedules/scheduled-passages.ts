// The schedules of the passages in the user's Active grimoires, as a column
// of the read that every page's header makes
// (src/server/features/site/shell-reads.ts).

import { type SQL, sql } from "drizzle-orm";
import { ANY_OPEN_GRIMOIRE } from "@/server/features/health/account-fact-reads.ts";
import { PASSAGE_SCHEDULE_FIELDS } from "@/server/features/schedules/passage-schedule-reads.ts";
import { type Row, readRowsSql } from "@/server/shared/db/read-rows.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import {
  passageSchedules,
  passages,
} from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// q is the statement's open_quest part.
const SCHEDULED_PASSAGE_FIELDS = {
  ...PASSAGE_SCHEDULE_FIELDS,
  listId: passageSchedules.listId,
  name: passages.name,
  type: passages.type,
  questId: sql`q.id`.mapWith(quests.id),
  grimoire: sql`q.name`.mapWith(quests.name),
  // A task's check-off lasts by the day of its grimoire's owner.
  ownerTimeZone: sql`q.time_zone`.mapWith(users.timeZone),
} as const;

type ScheduledPassage = Omit<Row<typeof SCHEDULED_PASSAGE_FIELDS>, "days"> & {
  readonly days: readonly number[];
};

// Every schedule, in the order of its day. Schedules that start together keep
// the order of their grimoires and passages.
const SCHEDULES_COLUMN: SQL<readonly ScheduledPassage[]> = readRowsSql(
  SCHEDULED_PASSAGE_FIELDS,
  (columns) => sql`
    select ${columns}
    from ${passageSchedules}
    join ${passages} on ${passages.id} = ${passageSchedules.listId}
    join open_quest q on q.id = ${passages.questId}
    where q.status = 'active' and ${passageSchedules.listId} = any(array(
      select id from ${passages} where quest_id = ${ANY_OPEN_GRIMOIRE}
    ))
    order by ${passageSchedules.startMinute}, q.created_at, q.id,
             ${passages.position}, ${passageSchedules.createdAt},
             ${passageSchedules.id}
  `,
);

export type { ScheduledPassage };
export { SCHEDULES_COLUMN };
