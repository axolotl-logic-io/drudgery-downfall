"use server";

import { pinAction } from "@/actions/shared/pin-action.ts";
import { HOME_WIDGET } from "@/domain/features/home/home-pins.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import type { PinActionResult } from "@/domain/shared/pins.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { changeHomePins } from "@/server/features/home/home-pin-writes.ts";

const CHANGE = pinChange(HOME_WIDGET);

// Pins, unpins or moves one of the user's Home widgets.
async function changeHomePinAction(change: unknown): Promise<PinActionResult> {
  const user = await requireUser();
  const input = CHANGE.safeParse(change);
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() => changeHomePins(user.id, input.data));
}

export { changeHomePinAction };
