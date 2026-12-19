"use server";

import { z } from "zod";
import { requireUser } from "@/server/auth/current-user.ts";
import {
  pinPassage,
  placePinnedPassage,
} from "@/server/writes/passages/passage-pin-store.ts";
import { AppError } from "@/shared/contracts/app-error.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { PIN_EDGE } from "@/shared/domain/passages/passage-pin-layout.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";

// What a pin button or a pinned list's move shows once it was sent.
interface PinResult {
  readonly ok: boolean;
  readonly message?: string;
}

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

function refused(error: unknown): PinResult {
  if (error instanceof AppError) {
    return { ok: false, message: error.message };
  }
  throw error;
}

// Pins the list after the quest's other pinned lists, or unpins it, for
// everyone in the quest.
async function pinPassageAction(
  questId: string,
  listId: string,
  pinned: boolean,
): Promise<PinResult> {
  const user = await requireUser();
  const input = PIN_ARGUMENTS.safeParse({ questId, listId, pinned });
  if (!input.success) {
    return { ok: false, message: PASSAGES_COPY.unavailable };
  }
  try {
    const outcome = await pinPassage(
      user.id,
      input.data.questId,
      input.data.listId,
      input.data.pinned,
    );
    if (outcome === "missing") {
      return { ok: false, message: PASSAGES_COPY.unavailable };
    }
    return { ok: true };
  } catch (error) {
    return refused(error);
  }
}

// Saves a pinned list’s placement for everyone in the quest.
async function placePinnedPassageAction(
  questId: string,
  listId: string,
  target: string | undefined,
  edge?: string,
): Promise<PinResult> {
  const user = await requireUser();
  const input = PLACE_ARGUMENTS.safeParse({ questId, listId, target, edge });
  if (!input.success) {
    return { ok: false, message: PASSAGES_COPY.unavailable };
  }
  try {
    const outcome = await placePinnedPassage(
      user.id,
      input.data.questId,
      input.data,
    );
    if (outcome === "missing") {
      return { ok: false, message: PASSAGES_COPY.unavailable };
    }
    return { ok: true };
  } catch (error) {
    return refused(error);
  }
}

export { pinPassageAction, placePinnedPassageAction };
