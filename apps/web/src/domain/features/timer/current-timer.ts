import { z } from "zod";
import {
  FOLLOWED_TIMERS,
  type FollowedTimer,
} from "@/domain/features/timer/sprints.ts";

interface CurrentTimer {
  readonly revision: number;
  readonly history: readonly FollowedTimer[];
}

const CURRENT_TIMER: z.ZodType<CurrentTimer> = z.object({
  revision: z.number().int().nonnegative(),
  history: FOLLOWED_TIMERS.readonly(),
});

export type { CurrentTimer };
export { CURRENT_TIMER };
