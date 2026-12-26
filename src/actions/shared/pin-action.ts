import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import {
  type ActionRecord,
  recordAction,
} from "@/server/features/analytics/record-action.ts";

function pinAction(
  action: ActionName,
  write: (record: ActionRecord) => Promise<PinResult>,
  queryFailed: string,
): Promise<ActionResult> {
  return refuseAppError(
    () =>
      recordAction(action, async (record): Promise<ActionResult> => {
        if ((await write(record)) === "missing") {
          record.refused("missing");
          return { kind: "problem" };
        }
        return { kind: "saved" };
      }),
    (text) => ({ kind: "problem", text }),
    queryFailed,
  );
}

export { pinAction };
