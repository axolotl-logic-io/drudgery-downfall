import { z } from "zod";
import { AIM_TIMES } from "@/shared/constants/schedules.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";

const SCHEDULE_DAYS = z
  .array(z.number().int().min(1).max(DAYS_PER_WEEK))
  .max(DAYS_PER_WEEK)
  .transform((days): readonly number[] => [...new Set(days)].toSorted((one, other) => one - other));

/** The same days as a form sends them, such as "1,3,5". */
const DAYS_FIELD = z
  .string()
  .transform((days) => (days === "" ? [] : days.split(",").map(Number)))
  .pipe(SCHEDULE_DAYS);

/** How often someone aims to do a habit: this many times in each period. */
const AIM = z.object({
  times: z.number().int().min(AIM_TIMES.min).max(AIM_TIMES.max),
  cadence: z.enum(CADENCES),
});
type Aim = z.infer<typeof AIM>;

/** Only a habit has an aim. */
const SCHEDULE = z.object({ days: SCHEDULE_DAYS, aim: AIM.optional() });

interface Schedule {
  readonly days: readonly number[];
  readonly aim?: Aim | undefined;
}

export type { Aim, Schedule };
export { AIM, DAYS_FIELD, SCHEDULE, SCHEDULE_DAYS };
