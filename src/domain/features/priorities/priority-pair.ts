import { z } from "zod";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import type { OneOffTask } from "@/domain/features/priorities/one-off-task.ts";
import { PRIORITY_RESULTS } from "@/shared/constants/priorities.ts";

const RATED_PAIR = z.object({
  first: TASK_ID,
  second: TASK_ID,
  result: z.enum(PRIORITY_RESULTS),
});

type RatedPair = z.infer<typeof RATED_PAIR>;

type PriorityPair = readonly [OneOffTask, OneOffTask];

interface RankedTask extends OneOffTask {
  readonly rating: number;
  readonly volatility: number;
}

export type { PriorityPair, RankedTask, RatedPair };
export { RATED_PAIR };
