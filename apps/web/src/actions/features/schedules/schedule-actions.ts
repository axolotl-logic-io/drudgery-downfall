"use server";

import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  type PassageSchedule,
  SCHEDULE_REQUEST,
} from "@/domain/features/schedules/passage-schedule.ts";
import type {
  ActionProblem,
  ActionResult,
  SavedAction,
} from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readPassageSchedules } from "@/server/features/schedules/passage-schedule-reads.ts";
import {
  removePassageSchedule,
  savePassageSchedule,
} from "@/server/features/schedules/schedule-writes.ts";

// The passage's schedules after the action, or why it couldn't run.
interface SavedSchedules extends SavedAction {
  readonly schedules: readonly PassageSchedule[];
}
type ScheduleResult = ActionResult<SavedSchedules>;

const PASSAGE = z.object({ grimoireId: GRIMOIRE_ID, passageId: PASSAGE_ID });
const SCHEDULE_ID = z.guid().toLowerCase();
const SAVE_REQUEST = PASSAGE.extend({
  schedule: SCHEDULE_REQUEST,
  id: SCHEDULE_ID.optional(),
});
const REMOVE_REQUEST = PASSAGE.extend({ id: SCHEDULE_ID });

const INVALID: ActionProblem = {
  kind: "problem",
  text: PASSAGES_COPY.invalidChange,
};

function answer(
  run: () => Promise<readonly PassageSchedule[] | "missing">,
): Promise<ScheduleResult> {
  return refuseAppError(
    async (): Promise<ScheduleResult> => {
      const schedules = await run();
      if (schedules === "missing") {
        return { kind: "problem", text: SCHEDULES_COPY.unavailable };
      }
      return { kind: "saved", schedules };
    },
    (text) => ({ kind: "problem", text }),
  );
}

async function readPassageSchedulesAction(
  grimoireId: string,
  passageId: string,
): Promise<ScheduleResult> {
  const user = await requireUser();
  const passage = PASSAGE.safeParse({ grimoireId, passageId }).data;
  if (passage === undefined) {
    return INVALID;
  }
  return await answer(() => readPassageSchedules(user.id, passage));
}

// Adds a schedule to the passage, or, with an id, changes that one.
async function savePassageScheduleAction(
  grimoireId: string,
  passageId: string,
  schedule: unknown,
  id?: string,
): Promise<ScheduleResult> {
  const user = await requireUser();
  const input = SAVE_REQUEST.safeParse({
    grimoireId,
    passageId,
    schedule,
    id,
  }).data;
  if (input === undefined) {
    return INVALID;
  }
  return await answer(() =>
    savePassageSchedule(user.id, input, input.schedule, input.id),
  );
}

async function removePassageScheduleAction(
  grimoireId: string,
  passageId: string,
  id: string,
): Promise<ScheduleResult> {
  const user = await requireUser();
  const input = REMOVE_REQUEST.safeParse({ grimoireId, passageId, id }).data;
  if (input === undefined) {
    return INVALID;
  }
  return await answer(() => removePassageSchedule(user.id, input, input.id));
}

export {
  readPassageSchedulesAction,
  removePassageScheduleAction,
  savePassageScheduleAction,
};
