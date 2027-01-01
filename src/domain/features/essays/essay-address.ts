import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

interface EssayAddress {
  readonly goalId: GoalId;
  readonly essayId: PassageId;
}

export type { EssayAddress };
