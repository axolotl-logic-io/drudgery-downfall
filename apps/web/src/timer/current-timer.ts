import { z } from "zod";
import type { CurrentTimer } from "@/shared/contracts/timer.ts";
import { FOLLOWED_TIMERS } from "./sprints.ts";

const CURRENT_TIMER: z.ZodType<CurrentTimer> = z.object({
  revision: z.number().int().nonnegative(),
  history: FOLLOWED_TIMERS.readonly(),
});

const EMPTY_TIMER: CurrentTimer = { revision: 0, history: [] };

export { CURRENT_TIMER, EMPTY_TIMER };
