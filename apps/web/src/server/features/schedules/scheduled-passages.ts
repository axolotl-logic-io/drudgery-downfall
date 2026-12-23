// The schedules of the passages in the user's Active grimoires, as a column
// of the read that every page's header makes
// (src/server/features/site/shell-reads.ts).

import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { PASSAGE_KIND } from "@/domain/features/passages/passage.ts";
import {
  SCHEDULE_REQUEST,
  type TodayPassage,
} from "@/domain/features/schedules/passage-schedule.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { ANY_OPEN_GRIMOIRE } from "@/server/features/health/account-fact-reads.ts";
import { byStartTime } from "@/server/features/schedules/schedule-hours.ts";
import { jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  passageSchedules,
  passages,
} from "@/server/shared/db/tables/passages.ts";

type ScheduledPassage = Omit<TodayPassage, "hours" | "tasks"> & {
  readonly id: string;
  readonly days: readonly number[];
  readonly startMinute: number;
  readonly endMinute: number;
  // A task's check-off lasts by the day of its grimoire's owner.
  readonly ownerTimeZone: string;
};

// Every schedule, in the order of its grimoire and passage. It reads the
// statement's open_quest part.
const SCHEDULES_COLUMN: SQL = jsonRows(sql`(
  select ${passageSchedules.id}, ${passageSchedules.days},
         ${passageSchedules.startMinute} as "startMinute",
         ${passageSchedules.endMinute} as "endMinute",
         ${passageSchedules.color}, ${passageSchedules.listId} as "listId",
         ${passages.name}, ${passages.type},
         q.id as "questId", q.name as grimoire, q.time_zone as "ownerTimeZone"
  from ${passageSchedules}
  join ${passages} on ${passages.id} = ${passageSchedules.listId}
  join open_quest q on q.id = ${passages.questId}
  where q.status = 'active' and ${passageSchedules.listId} = any(array(
    select id from ${passages} where quest_id = ${ANY_OPEN_GRIMOIRE}
  ))
  order by q.created_at, q.id, ${passages.position},
           ${passageSchedules.createdAt}, ${passageSchedules.id}
)`);

const SCHEDULE_ROWS = z.array(
  z.object({
    id: z.string(),
    days: z.unknown(),
    startMinute: z.unknown(),
    endMinute: z.unknown(),
    color: z.unknown(),
    listId: z.string(),
    name: z.string(),
    type: z.string(),
    questId: z.string(),
    grimoire: z.string(),
    ownerTimeZone: z.string(),
  }),
);

// The schedules in the order of their day. Schedules with the same hours
// keep the order of their grimoires and passages.
function scheduledPassagesOf(
  rows: z.infer<typeof SCHEDULE_ROWS>,
): readonly ScheduledPassage[] {
  return byStartTime(
    rows.flatMap(({ days, startMinute, endMinute, color, ...passage }) => {
      const schedule = SCHEDULE_REQUEST.safeParse({
        days,
        startMinute,
        endMinute,
        color,
      }).data;
      const questId = GRIMOIRE_ID.safeParse(passage.questId).data;
      const type = PASSAGE_KIND.safeParse(passage.type).data;
      if (
        schedule === undefined ||
        questId === undefined ||
        type === undefined
      ) {
        return [];
      }
      return [{ ...passage, ...schedule, questId, type }];
    }),
  );
}

export type { ScheduledPassage };
export { SCHEDULE_ROWS, SCHEDULES_COLUMN, scheduledPassagesOf };
