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
  kind: PassageHistoryRequest["change"]["kind"] = "undo",
): SavedPassageChange {
  return {
    kind: "saved",
    historyRequest: { grimoireId, passageId, change: { kind, version } },
  };
}

export { savedPassageChange };
