import { z } from "zod";
import type { CurrentTimer } from "@/shared/contracts/timer.ts";
import { SCHEDULE } from "./schedule.ts";

const CURRENT_TIMER: z.ZodType<CurrentTimer> = z.object({
  revision: z.number().int().nonnegative(),
  schedule: SCHEDULE.optional(),
});

const EMPTY_TIMER: CurrentTimer = { revision: 0 };

export { CURRENT_TIMER, EMPTY_TIMER };
