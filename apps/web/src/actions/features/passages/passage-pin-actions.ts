"use server";

import { z } from "zod";
import { pinAction } from "@/actions/shared/pin-action.ts";
import {
  PASSAGE_ID,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import type { PinActionResult } from "@/domain/shared/pins.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  pinPassage,
  placePinnedPassage,
} from "@/server/features/passages/passage-pin-writes.ts";

const REQUEST = z.object({
  questId: GRIMOIRE_ID,
  change: pinChange<PassageId>(PASSAGE_ID),
});

// Pins, unpins or moves one of the quest's lists, for everyone in the quest.
async function changePassagePinAction(
  request: unknown,
): Promise<PinActionResult> {
  const user = await requireUser();
  const input = REQUEST.safeParse(request);
  if (!input.success) {
    return { ok: false };
  }
  const { questId, change } = input.data;
  return await pinAction(() => {
    if (change.kind === "pin") {
      return pinPassage(user.id, questId, change.id, change.pinned);
    }
    const { id: listId, target, edge } = change;
    return placePinnedPassage(user.id, questId, { listId, target, edge });
  });
}

export { changePassagePinAction };
