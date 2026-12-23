import type { PinActionResult, PinResult } from "@/domain/shared/pins.ts";
import { refuseAppError } from "./refuse-app-error.ts";

// Runs a pin write for a Server Action: ok unless its pin is missing, with
// the message of an AppError it throws.
function pinAction(write: () => Promise<PinResult>): Promise<PinActionResult> {
  return refuseAppError(
    async () => ({ ok: (await write()) !== "missing" }),
    (message) => ({ ok: false, message }),
  );
}

export { pinAction };
