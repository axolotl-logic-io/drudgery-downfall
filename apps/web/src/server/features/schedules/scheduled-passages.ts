// The schedules of the passages in the user's Active grimoires, as a column
// of the read that every page's header makes
// (src/server/features/site/shell-reads.ts).

import { eq, type SQL } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { PASSAGE_SCHEDULE_FIELDS } from "@/server/features/schedules/passage-schedule-reads.ts";
import {
  inActiveGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { isAnyOf } from "@/server/shared/db/statement-part.ts";
import {
  passageSchedules,
  passages,
} from "@/server/shared/db/tables/passages.ts";

const GRIMOIRE: typeof OPEN_GRIMOIRES.columns = OPEN_GRIMOIRES.columns;

const SCHEDULED_PASSAGE_FIELDS = {
  ...PASSAGE_SCHEDULE_FIELDS,
  passageId: passageSchedules.passageId,
  name: passages.name,
  type: passages.type,
  grimoireId: GRIMOIRE.id,
  grimoire: GRIMOIRE.name,
  // A task's check-off lasts by the day of its grimoire's owner.
  ownerTimeZone: GRIMOIRE.timeZone,
} as const;

type ScheduledPassage = Omit<Row<typeof SCHEDULED_PASSAGE_FIELDS>, "days"> & {
  readonly days: readonly number[];
};

// Every schedule, in the order of its day. Schedules that start together keep
// the order of their grimoires and passages.
const SCHEDULES_COLUMN: SQL<readonly ScheduledPassage[]> = readRows(
  SCHEDULED_PASSAGE_FIELDS,
  (select) =>
    select
      .from(passageSchedules)
      .innerJoin(passages, eq(passages.id, passageSchedules.passageId))
      .innerJoin(OPEN_GRIMOIRES.table, eq(passages.grimoireId, GRIMOIRE.id))
      .where(
        isAnyOf(
          passageSchedules.passageId,
          new QueryBuilder()
            .select({ id: passages.id })
            .from(passages)
            .where(inActiveGrimoire(passages.grimoireId)),
        ),
      )
      .orderBy(
        passageSchedules.startMinute,
        GRIMOIRE.createdAt,
        GRIMOIRE.id,
        passages.position,
        passageSchedules.createdAt,
        passageSchedules.id,
      ),
);

export type { ScheduledPassage };
export { SCHEDULES_COLUMN };
