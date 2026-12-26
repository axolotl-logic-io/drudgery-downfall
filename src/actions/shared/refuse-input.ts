import { recordAsker } from "@/actions/shared/record-asker.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";

// Answers a request that can't be read, before anything looks up the session.
function refuseInput(action: ActionName, text: string): Promise<ActionProblem> {
  return recordAction(action, (record): Promise<ActionProblem> => {
    recordAsker(record);
    record.refused("invalid-input");
    return Promise.resolve({ kind: "problem", text });
  });
}

export { refuseInput };
