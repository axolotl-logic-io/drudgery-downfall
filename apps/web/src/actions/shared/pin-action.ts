import { AppError } from "@/shared/contracts/app-error.ts";
import type { PinActionResult, PinResult } from "@/shared/contracts/pins.ts";

// Runs a pin write for a Server Action: ok unless its pin is missing, with
// the message of an AppError it throws.
async function pinAction(
  write: () => Promise<PinResult>,
): Promise<PinActionResult> {
  try {
    return { ok: (await write()) !== "missing" };
  } catch (error) {
    if (error instanceof AppError) {
      return { ok: false, message: error.message };
    }
    throw error;
  }
}

export { pinAction };
