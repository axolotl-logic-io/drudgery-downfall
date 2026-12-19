"use server";

import { pinAction } from "@/actions/shared/pin-action.ts";
import { requireUser } from "@/auth/current-user.ts";
import { changeHomePins } from "@/home/home-pin-store.ts";
import { HOME_PIN_CHANGE } from "@/home/home-pins.ts";
import type { PinActionResult } from "@/shared/contracts/pins.ts";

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
