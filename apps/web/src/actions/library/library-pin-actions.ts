"use server";

import { z } from "zod";
import { pinAction } from "@/actions/shared/pin-action.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { ensureLife } from "@/server/writes/grimoires/store.ts";
import {
  pinLibraryGrimoire,
  placeLibraryPin,
  setLibraryPinPassages,
} from "@/server/writes/library/library-pin-writes.ts";
import type { PinActionResult } from "@/shared/contracts/pins.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { PIN_EDGE } from "@/shared/domain/passages/passage-pin-layout.ts";

const MAX_PINNED_PASSAGES = 200;

const PIN_ARGUMENTS = z.object({ questId: GRIMOIRE_ID, pinned: z.boolean() });
const PLACE_ARGUMENTS = z
  .object({
    questId: GRIMOIRE_ID,
    target: GRIMOIRE_ID.optional(),
    edge: PIN_EDGE.optional(),
  })
  .refine(({ target, edge }) => edge === undefined || target !== undefined);
const SHOW_ARGUMENTS = z.object({
  questId: GRIMOIRE_ID,
  listIds: PASSAGE_ID.array().max(MAX_PINNED_PASSAGES).nullable(),
});

async function pinLibraryGrimoireAction(
  questId: string,
  pinned: boolean,
): Promise<PinActionResult> {
  const user = await requireUser();
  const input = PIN_ARGUMENTS.safeParse({ questId, pinned });
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() =>
    pinLibraryGrimoire(user.id, input.data.questId, input.data.pinned),
  );
}

async function placeLibraryPinAction(
  questId: string,
  target?: string,
  edge?: string,
): Promise<PinActionResult> {
  const user = await requireUser();
  const input = PLACE_ARGUMENTS.safeParse({ questId, target, edge });
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() => placeLibraryPin(user.id, input.data));
}

async function setLibraryPinPassagesAction(
  questId: string,
  listIds: readonly string[] | null,
): Promise<PinActionResult> {
  const user = await requireUser();
  const input = SHOW_ARGUMENTS.safeParse({ questId, listIds });
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() =>
    setLibraryPinPassages(user.id, input.data.questId, input.data.listIds),
  );
}

async function prepareLibraryLifeAction(): Promise<void> {
  const user = await requireUser();
  await ensureLife(user.id);
}

export {
  pinLibraryGrimoireAction,
  placeLibraryPinAction,
  prepareLibraryLifeAction,
  setLibraryPinPassagesAction,
};
