import { z } from "zod";
import { INSTANT_MS, SCHEDULE } from "@/domain/features/timer/schedule.ts";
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

/** The timer of the live fight that someone is in, and when the site looked. */
const FIGHT_TIMER = z.object({ schedule: SCHEDULE.nullable(), readAt: INSTANT_MS }).readonly();
type FightTimer = z.infer<typeof FIGHT_TIMER>;

interface SavedTimer extends SavedAction {
  readonly timer: CurrentTimer;
}

export type { CurrentTimer, FightTimer, SavedTimer, SharedSchedule };
export { CURRENT_TIMER, FIGHT_TIMER, SHARED_SCHEDULE };
