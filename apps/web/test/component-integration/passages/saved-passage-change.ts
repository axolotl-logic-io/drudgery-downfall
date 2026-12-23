import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PassageHistoryRequest } from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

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
