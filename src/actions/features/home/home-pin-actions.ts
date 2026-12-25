"use server";

import { pinAction } from "@/actions/shared/pin-action.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { HOME_WIDGET } from "@/domain/features/home/home-pins.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { changeHomePins } from "@/server/features/home/home-pin-writes.ts";

const CHANGE = pinChange(HOME_WIDGET);

// Pins, unpins or moves one of the user's Home widgets.
async function changeHomePinAction(change: unknown): Promise<ActionResult> {
  const input = CHANGE.safeParse(change).data;
  if (input === undefined) {
    return { kind: "problem", text: HOME_COPY.pinFailed };
  }
  return await pinAction(async () => {
    const user = await requireUser();
    return await changeHomePins(user.id, input);
  }, HOME_COPY.pinFailed);
}

export { changeHomePinAction };
