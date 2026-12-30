import { z } from "zod";
import { SCHEDULE } from "@/domain/features/timer/schedule.ts";
import { FOLLOWED_TIMERS } from "@/domain/features/timer/sprints.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";

const REVISION = z.number().int().nonnegative();

const CURRENT_TIMER = z
  .object({
    revision: REVISION,
    history: FOLLOWED_TIMERS.readonly(),
  })
  .readonly();
type CurrentTimer = z.infer<typeof CURRENT_TIMER>;

const SHARED_SCHEDULE = z.object({ revision: REVISION, schedule: SCHEDULE.nullable() }).readonly();
type SharedSchedule = z.infer<typeof SHARED_SCHEDULE>;

interface SavedTimer extends SavedAction {
  readonly timer: CurrentTimer;
}

export type { CurrentTimer, SavedTimer, SharedSchedule };
export { CURRENT_TIMER, SHARED_SCHEDULE };
