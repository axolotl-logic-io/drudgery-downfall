"use server";

import { z } from "zod";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  type PassageSchedule,
  SCHEDULE_REQUEST,
} from "@/domain/features/schedules/passage-schedule.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readPassageSchedules } from "@/server/features/schedules/passage-schedule-reads.ts";
import {
  removePassageSchedule,
  savePassageSchedule,
} from "@/server/features/schedules/schedule-writes.ts";

// The passage's schedules after the action, or why it couldn't run.
type ScheduleResult =
  | { readonly ok: true; readonly schedules: readonly PassageSchedule[] }
  | { readonly ok: false; readonly message: string };

const PASSAGE = z.object({ questId: GRIMOIRE_ID, listId: PASSAGE_ID });
const SCHEDULE_ID = z.guid().toLowerCase();

function answer(
  schedules: readonly PassageSchedule[] | undefined,
): ScheduleResult {
  if (schedules === undefined) {
    return { ok: false, message: SCHEDULES_COPY.unavailable };
  }
  return { ok: true, schedules };
}

async function readPassageSchedulesAction(
  questId: string,
  listId: string,
): Promise<ScheduleResult> {
  const user = await requireUser();
  const passage = PASSAGE.parse({ questId, listId });
  return answer(await readPassageSchedules(user.id, passage));
}

// Adds a schedule to the passage, or, with an id, changes that one.
async function savePassageScheduleAction(
  questId: string,
  listId: string,
  schedule: unknown,
  id?: string,
): Promise<ScheduleResult> {
  const user = await requireUser();
  const passage = PASSAGE.parse({ questId, listId });
  const request = SCHEDULE_REQUEST.parse(schedule);
  const scheduleId = SCHEDULE_ID.optional().parse(id);
  return answer(
    await savePassageSchedule(user.id, passage, request, scheduleId),
  );
}

async function removePassageScheduleAction(
  questId: string,
  listId: string,
  id: string,
): Promise<ScheduleResult> {
  const user = await requireUser();
  const passage = PASSAGE.parse({ questId, listId });
  const scheduleId = SCHEDULE_ID.parse(id);
  return answer(await removePassageSchedule(user.id, passage, scheduleId));
}

export {
  readPassageSchedulesAction,
  removePassageScheduleAction,
  savePassageScheduleAction,
};
