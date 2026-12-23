import { z } from "zod";
import { FOLLOWED_TIMERS } from "@/domain/features/timer/sprints.ts";

const CURRENT_TIMER = z
  .object({
    revision: z.number().int().nonnegative(),
    history: FOLLOWED_TIMERS.readonly(),
  })
  .readonly();
type CurrentTimer = z.infer<typeof CURRENT_TIMER>;

export type { CurrentTimer };
export { CURRENT_TIMER };
