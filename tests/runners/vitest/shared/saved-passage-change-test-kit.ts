import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PassageHistoryRequest } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

function savedWithHistory(
  goalId: GoalId,
  passageId: PassageId,
  version: number,
): { kind: "saved"; historyRequest: PassageHistoryRequest } {
  return {
    kind: "saved",
    historyRequest: {
      goalId,
      passageId,
      change: { kind: "undo", version },
    },
  };
}

export { savedWithHistory };
