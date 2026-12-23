// One passage's schedules, which its settings list.
import { and, asc, eq } from "drizzle-orm";
import {
  type PassageSchedule,
  SCHEDULE_REQUEST,
} from "@/domain/features/schedules/passage-schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import {
  passageOpenTo,
  passageScheduleOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import {
  passageSchedules,
  passages,
} from "@/server/shared/db/tables/passages.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const SCHEDULE_COLUMNS: {
  readonly id: typeof passageSchedules.id;
  readonly days: typeof passageSchedules.days;
  readonly startMinute: typeof passageSchedules.startMinute;
  readonly endMinute: typeof passageSchedules.endMinute;
  readonly color: typeof passageSchedules.color;
} = {
  id: passageSchedules.id,
  days: passageSchedules.days,
  startMinute: passageSchedules.startMinute,
  endMinute: passageSchedules.endMinute,
  color: passageSchedules.color,
};

const START_ORDER = [
  asc(passageSchedules.startMinute),
  asc(passageSchedules.createdAt),
  asc(passageSchedules.id),
] as const;

type ScheduleRow = Pick<
  typeof passageSchedules.$inferSelect,
  keyof typeof SCHEDULE_COLUMNS
>;

function toSchedules(rows: readonly ScheduleRow[]): PassageSchedule[] {
  return rows.flatMap(({ id, ...fields }) => {
    const schedule = SCHEDULE_REQUEST.safeParse(fields).data;
    if (schedule === undefined) {
      return [];
    }
    return [{ id, ...schedule }];
  });
}

// The passage's schedules in start-time order, or undefined when the
// passage isn't open to user. The query starts from the passage, so one
// without schedules still gives a row.
async function readPassageSchedules(
  user: UserId,
  { questId, listId }: PassageAddress,
): Promise<readonly PassageSchedule[] | undefined> {
  const rows = await withAppErrors("readPassageSchedules", () =>
    getDb()
      .select({ schedule: SCHEDULE_COLUMNS })
      .from(passages)
      .leftJoin(
        passageSchedules,
        and(
          eq(passageSchedules.listId, passages.id),
          passageScheduleOpenTo(user),
        ),
      )
      .where(
        and(
          eq(passages.questId, questId),
          eq(passages.id, listId),
          passageOpenTo(user),
        ),
      )
      .orderBy(...START_ORDER),
  );
  if (rows.length === 0) {
    return undefined;
  }
  return toSchedules(rows.flatMap(({ schedule }) => schedule ?? []));
}

export type { ScheduleRow };
export { readPassageSchedules, toSchedules };
