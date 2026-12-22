"use server";

import { pinAction } from "@/actions/shared/pin-action.ts";
import { HOME_PIN_CHANGE } from "@/domain/home/home-pins.ts";
import type { PinActionResult } from "@/domain/pins.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { changeHomePins } from "@/server/db/features/home/home-pin-writes.ts";

// Pins, unpins or moves one of the user's Home widgets.
async function changeHomePinAction(change: unknown): Promise<PinActionResult> {
  const user = await requireUser();
  const input = HOME_PIN_CHANGE.safeParse(change);
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() => changeHomePins(user.id, input.data));
}

export { changeHomePinAction };
