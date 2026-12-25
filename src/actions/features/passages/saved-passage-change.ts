import type {
  PassageHistoryRequest,
  SavedPassageChange,
} from "@/domain/features/passages/task.ts";

// A saved change to a passage's tasks, with the request that reverses it.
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
