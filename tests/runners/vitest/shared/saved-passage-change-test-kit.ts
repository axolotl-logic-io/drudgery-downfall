import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PassageHistoryRequest } from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

function savedWithHistory(
  grimoireId: GrimoireId,
  passageId: PassageId,
  version: number,
): { kind: "saved"; historyRequest: PassageHistoryRequest } {
  return {
    kind: "saved",
    historyRequest: {
      grimoireId,
      passageId,
      change: { kind: "undo", version },
    },
  };
}

export { savedWithHistory };
