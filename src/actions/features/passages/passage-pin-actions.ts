"use server";

import { z } from "zod";
import { pinAction } from "@/actions/shared/pin-action.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import {
  PASSAGE_ID,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  pinPassage,
  placePinnedPassage,
} from "@/server/features/passages/passage-pin-writes.ts";

const REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  change: pinChange<PassageId>(PASSAGE_ID),
});

// Pins, unpins or moves one of the grimoire's passages, for everyone in the
// grimoire.
async function changePassagePinAction(request: unknown): Promise<ActionResult> {
  const input = REQUEST.safeParse(request);
  if (!input.success) {
    return { kind: "problem", text: PASSAGES_COPY.invalidChange };
  }
  const { grimoireId, change } = input.data;
  const result = await pinAction(async () => {
    const user = await requireUser();
    if (change.kind === "pin") {
      return await pinPassage(user.id, grimoireId, change.id, change.pinned);
    }
    const { id: passageId, target, edge } = change;
    return await placePinnedPassage(user.id, grimoireId, {
      passageId,
      target,
      edge,
    });
  }, PASSAGES_COPY.pinFailed);
  if (result.kind === "saved") {
    return result;
  }
  return { kind: "problem", text: result.text ?? PASSAGES_COPY.unavailable };
}

export { changePassagePinAction };
