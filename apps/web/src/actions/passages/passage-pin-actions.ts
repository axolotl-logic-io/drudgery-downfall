"use server";

import { z } from "zod";
import { pinAction } from "@/actions/shared/pin-action.ts";
import { GRIMOIRE_ID } from "@/domain/ids.ts";
import { PASSAGE_ID } from "@/domain/passages/passage.ts";
import { PIN_EDGE } from "@/domain/passages/passage-pin-layout.ts";
import type { PinActionResult } from "@/domain/pins.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import {
  pinPassage,
  placePinnedPassage,
} from "@/server/db/features/passages/passage-pin-writes.ts";

const PIN_ARGUMENTS = z.object({
  questId: GRIMOIRE_ID,
  listId: PASSAGE_ID,
  pinned: z.boolean(),
});

const PLACE_ARGUMENTS = z
  .object({
    questId: GRIMOIRE_ID,
    listId: PASSAGE_ID,
    target: PASSAGE_ID.optional(),
    edge: PIN_EDGE.optional(),
  })
  .refine(({ target, edge }) => edge === undefined || target !== undefined);

// Pins the list after the quest's other pinned lists, or unpins it, for
// everyone in the quest.
async function pinPassageAction(
  questId: string,
  listId: string,
  shouldBePinned: boolean,
): Promise<PinActionResult> {
  const user = await requireUser();
  const input = PIN_ARGUMENTS.safeParse({
    questId,
    listId,
    pinned: shouldBePinned,
  });
  if (!input.success) {
    return { ok: false };
  }
  const { data } = input;
  return await pinAction(() =>
    pinPassage(user.id, data.questId, data.listId, data.pinned),
  );
}

// Saves a pinned list’s placement for everyone in the quest.
async function placePinnedPassageAction(
  questId: string,
  listId: string,
  target: string | undefined,
  edge?: string,
): Promise<PinActionResult> {
  const user = await requireUser();
  const input = PLACE_ARGUMENTS.safeParse({ questId, listId, target, edge });
  if (!input.success) {
    return { ok: false };
  }
  const { data } = input;
  return await pinAction(() => placePinnedPassage(user.id, data.questId, data));
}

export { pinPassageAction, placePinnedPassageAction };
