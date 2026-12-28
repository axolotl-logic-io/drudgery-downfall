import { recordedAction } from "@/actions/shared/recorded-action.ts";
import type { ActionName } from "@/domain/features/analytics/usage-event.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import type { ActionRecord } from "@/server/features/analytics/record-action.ts";

function pinAction(
  action: ActionName,
  write: (record: ActionRecord) => Promise<PinResult>,
  queryFailed: string,
): Promise<ActionResult> {
  return recordedAction(
    action,
    async (record): Promise<ActionResult> => {
      if ((await write(record)) === "missing") {
        record.refused("missing");
        return { kind: "problem" };
      }
      return { kind: "saved" };
    },
    queryFailed,
  );
}

export { pinAction };
