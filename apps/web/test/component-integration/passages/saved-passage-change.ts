import type { GrimoireId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import type { PassageHistoryRequest } from "@/domain/passages/task.ts";

function savedWithHistory(
  questId: GrimoireId,
  listId: PassageId,
  version: number,
  kind: "undo" | "redo" = "undo",
): { kind: "saved"; historyRequest: PassageHistoryRequest } {
  return {
    kind: "saved",
    historyRequest: { questId, listId, change: { kind, version } },
  };
}

export { savedWithHistory };
