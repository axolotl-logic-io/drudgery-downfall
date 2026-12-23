// The schedules of the passages in the user's Active grimoires, and the one
// that colors the header now. Home shows today's with their tasks
// (src/components/features/schedules/today-passages.ts).

import type { ScheduleColor } from "@/domain/features/schedules/passage-schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  isActiveAt,
  weekTimeIn,
} from "@/server/features/schedules/schedule-hours.ts";
import type { ScheduledPassage } from "@/server/features/schedules/scheduled-passages.ts";
import { readShell } from "@/server/features/site/shell-reads.ts";
import { systemNow } from "@/util/shared/clock.ts";

// The schedules of the passages in the user's Active grimoires, in the
// order of their day, from the read that every page's header makes.
async function readScheduledPassages(
  user: UserId,
): Promise<readonly ScheduledPassage[]> {
  const { schedules } = await readShell(user);
  return schedules;
}

// The schedule running now in the user's time zone, whose passage's name
// and color the header takes. When several overlap, the one that started
// first.
async function readScheduleHeader(
  user: UserId,
  timeZone: string,
): Promise<
  { readonly name: string; readonly color: ScheduleColor } | undefined
> {
  const now = weekTimeIn(systemNow(), timeZone);
  const running = (await readScheduledPassages(user)).find((candidate) =>
    isActiveAt(candidate, now),
  );
  if (running === undefined) {
    return undefined;
  }
  return { name: running.name, color: running.color };
}

export { readScheduledPassages, readScheduleHeader };
