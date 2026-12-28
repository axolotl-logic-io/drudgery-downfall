import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import type { ActionProblem } from "@/domain/shared/action-result.ts";
import {
  type ActionRecord,
  recordAction,
} from "@/server/features/analytics/record-action.ts";

/**
 * Runs an action and records how it ended. A known fault becomes a problem that
 * the page can show. A failed query says `queryFailed`.
 */
function recordedAction<Result>(
  action: ActionName,
  run: (record: ActionRecord) => Promise<Result>,
  queryFailed: string,
): Promise<Result | Required<ActionProblem>> {
  return refuseAppError(
    () => recordAction(action, run),
    (text): Required<ActionProblem> => ({ kind: "problem", text }),
    queryFailed,
  );
}

export { recordedAction };
