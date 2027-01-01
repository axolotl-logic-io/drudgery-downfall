import type { PassageHistoryRequest, SavedPassageChange } from "@/domain/features/passages/task.ts";

function savedPassageChange(
  { goalId, passageId }: Pick<PassageHistoryRequest, "goalId" | "passageId">,
  version: number,
): SavedPassageChange {
  return {
    kind: "saved",
    historyRequest: {
      goalId,
      passageId,
      change: { kind: "undo", version },
    },
  };
}

export { savedPassageChange };
