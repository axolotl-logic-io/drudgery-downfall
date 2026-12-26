import { recordAsker } from "@/actions/shared/record-asker.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";

// Answers a request that can't be read, before anything looks up the session.
function refuseInput(action: ActionName, text: string): Promise<ActionProblem> {
  return recordAction(action, async (record): Promise<ActionProblem> => {
    await recordAsker(record);
    record.refused("invalid-input");
    return { kind: "problem", text };
  });
}

export { refuseInput };
