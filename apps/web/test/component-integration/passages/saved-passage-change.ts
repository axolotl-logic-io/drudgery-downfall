import type { GrimoireId } from "@/ids.ts";
import type { PassageId } from "@/passages/passage.ts";
import type { PassageHistoryRequest } from "@/passages/spell.ts";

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
