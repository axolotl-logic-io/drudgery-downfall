import type {
  PassageHistoryRequest,
  SavedPassageChange,
} from "@/domain/features/passages/task.ts";

// A saved change to a passage's tasks, with the request that reverses it.
function savedPassageChange(
  { questId, listId }: Pick<PassageHistoryRequest, "questId" | "listId">,
  version: number,
  kind: PassageHistoryRequest["change"]["kind"] = "undo",
): SavedPassageChange {
  return {
    kind: "saved",
    historyRequest: { questId, listId, change: { kind, version } },
  };
}

export { savedPassageChange };
