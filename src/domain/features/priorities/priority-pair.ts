import { z } from "zod";
import type { OneOffTask } from "@/domain/features/inbox/inbox-task.ts";
import {
  PRIORITY_KINDS,
  PRIORITY_RESULTS,
} from "@/shared/constants/priorities.ts";

const ITEM_ID = z.guid().toLowerCase();

const RATED_PAIR = z.object({
  kind: z.enum(PRIORITY_KINDS),
  first: ITEM_ID,
  second: ITEM_ID,
  result: z.enum(PRIORITY_RESULTS),
});

type RatedPair = z.infer<typeof RATED_PAIR>;
type PriorityKind = RatedPair["kind"];

interface PriorityItem {
  readonly id: string;
  readonly name: string;
  readonly grimoire: string | null;
  readonly passage: string | null;
  readonly task: OneOffTask | null;
}

type PriorityPairs = Readonly<
  Record<PriorityKind, readonly [PriorityItem, PriorityItem] | null>
>;

export type { PriorityItem, PriorityKind, PriorityPairs, RatedPair };
export { RATED_PAIR };
