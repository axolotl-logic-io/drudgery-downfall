import { INBOX_TASKS } from "#storybook/shared/home.ts";
import type { PriorityPair, RankedTask } from "@/domain/features/priorities/priority-pair.ts";
import { NEW_PRIORITY } from "@/shared/constants/priorities.ts";

const RATINGS: readonly Pick<RankedTask, "rating" | "volatility">[] = [
  { rating: 1907.4, volatility: 0.089_975 },
  { rating: 1611.2, volatility: 0.090_018 },
  NEW_PRIORITY,
  NEW_PRIORITY,
  { rating: 1431.8, volatility: 0.090_03 },
  { rating: 1093.1, volatility: 0.089_975 },
];

const RANKED_TASKS: readonly RankedTask[] = INBOX_TASKS.map(({ task, goal, passage }, index) => ({
  ...task,
  goal,
  passage,
  taskNumber: index + 1,
  ...(RATINGS[index] ?? NEW_PRIORITY),
}));

const [FIRST, SECOND] = RANKED_TASKS;

const PRIORITY_PAIR: PriorityPair | null =
  FIRST === undefined || SECOND === undefined ? null : [FIRST, SECOND];

export { PRIORITY_PAIR, RANKED_TASKS };
