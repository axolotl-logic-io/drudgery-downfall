import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

interface GoalPin extends PassagePin<GoalId> {
  readonly shownPassageIds: readonly PassageId[] | null;
}

export type { GoalPin };
