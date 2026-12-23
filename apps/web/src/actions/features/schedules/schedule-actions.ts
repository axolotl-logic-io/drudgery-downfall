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
  const passage = PASSAGE.safeParse({ questId, listId }).data;
  if (passage === undefined) {
    return answer(undefined);
  }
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
  const passage = PASSAGE.safeParse({ questId, listId }).data;
  const request = SCHEDULE_REQUEST.safeParse(schedule);
  const scheduleId = SCHEDULE_ID.optional().safeParse(id);
  if (passage === undefined || !scheduleId.success) {
    return answer(undefined);
  }
  if (!request.success) {
    let message: string = SCHEDULES_COPY.problems.times;
    if (request.error.issues[0]?.path[0] === "days") {
      message = SCHEDULES_COPY.problems.days;
    }
    return { ok: false, message };
  }
  return answer(
    await savePassageSchedule(user.id, passage, request.data, scheduleId.data),
  );
}

async function removePassageScheduleAction(
  questId: string,
  listId: string,
  id: string,
): Promise<ScheduleResult> {
  const user = await requireUser();
  const passage = PASSAGE.safeParse({ questId, listId }).data;
  const scheduleId = SCHEDULE_ID.safeParse(id).data;
  if (passage === undefined || scheduleId === undefined) {
    return answer(undefined);
  }
  return answer(await removePassageSchedule(user.id, passage, scheduleId));
}

export {
  readPassageSchedulesAction,
  removePassageScheduleAction,
  savePassageScheduleAction,
};
