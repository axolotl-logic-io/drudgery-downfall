import { z } from "zod";
import { SCHEDULE } from "@/domain/features/timer/schedule.ts";
import { FOLLOWED_TIMERS } from "@/domain/features/timer/sprints.ts";

const REVISION = z.number().int().nonnegative();

const CURRENT_TIMER = z
  .object({
    revision: REVISION,
    history: FOLLOWED_TIMERS.readonly(),
  })
  .readonly();
type CurrentTimer = z.infer<typeof CURRENT_TIMER>;

const SHARED_SCHEDULE = z
  .object({ revision: REVISION, schedule: SCHEDULE.nullable() })
  .readonly();
type SharedSchedule = z.infer<typeof SHARED_SCHEDULE>;

export type { CurrentTimer, SharedSchedule };
export { CURRENT_TIMER, SHARED_SCHEDULE };
