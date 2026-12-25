import type {
  PassageHistoryRequest,
  SavedPassageChange,
} from "@/domain/features/passages/task.ts";

function savedPassageChange(
  {
    grimoireId,
    passageId,
  }: Pick<PassageHistoryRequest, "grimoireId" | "passageId">,
  version: number,
): SavedPassageChange {
  return {
    kind: "saved",
    historyRequest: {
      grimoireId,
      passageId,
      change: { kind: "undo", version },
    },
  };
}

export { savedPassageChange };
