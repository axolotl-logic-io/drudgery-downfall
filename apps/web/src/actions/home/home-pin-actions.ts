"use server";

import { pinAction } from "@/actions/shared/pin-action.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { changeHomePins } from "@/server/writes/home/home-pin-writes.ts";
import type { PinActionResult } from "@/shared/contracts/pins.ts";
import { HOME_PIN_CHANGE } from "@/shared/domain/home/home-pins.ts";

// Pins, unpins or moves one of the user's Home sections.
async function changeHomePinAction(change: unknown): Promise<PinActionResult> {
  const user = await requireUser();
  const input = HOME_PIN_CHANGE.safeParse(change);
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() => changeHomePins(user.id, input.data));
}

export { changeHomePinAction };
