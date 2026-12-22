import { z } from "zod";
import { FOLLOWED_TIMERS, type FollowedTimer } from "./sprints.ts";

interface CurrentTimer {
  readonly revision: number;
  readonly history: readonly FollowedTimer[];
}

const CURRENT_TIMER: z.ZodType<CurrentTimer> = z.object({
  revision: z.number().int().nonnegative(),
  history: FOLLOWED_TIMERS.readonly(),
});

const EMPTY_TIMER: CurrentTimer = { revision: 0, history: [] };

export type { CurrentTimer };
export { CURRENT_TIMER, EMPTY_TIMER };
