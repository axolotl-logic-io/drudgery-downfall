import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { PinResult } from "@/domain/shared/pins.ts";

// Runs a pin write for a Server Action: saved unless its pin is missing, with
// the message of an AppError it throws, or queryFailed when a query failed.
function pinAction(
  write: () => Promise<PinResult>,
  queryFailed: string,
): Promise<ActionResult> {
  return refuseAppError(
    async (): Promise<ActionResult> => ({
      kind: (await write()) === "missing" ? "problem" : "saved",
    }),
    (text) => ({ kind: "problem", text }),
    queryFailed,
  );
}

export { pinAction };
