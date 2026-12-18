"use server";

import { z } from "zod";
import { requireUser } from "@/server/auth/current-user.ts";
import { AppError } from "@/shared/contracts/app-error.ts";
import { ensureLife } from "@/server/writes/grimoires/store.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import {
  pinLibraryGrimoire,
  placeLibraryPin,
  setLibraryPinPassages,
} from "@/server/writes/library/library-pin-writes.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { PIN_EDGE } from "@/shared/domain/passages/passage-pin-layout.ts";
import type {
  LibraryPinActionResult,
  LibraryPinResult,
} from "@/shared/contracts/library-pins.ts";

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
  listIds: PASSAGE_ID.array().nullable(),
});

async function pinAction(
  write: () => Promise<LibraryPinResult>,
): Promise<LibraryPinActionResult> {
  try {
    return { ok: (await write()) !== "missing" };
  } catch (error) {
    if (error instanceof AppError) {
      return { ok: false, message: error.message };
    }
    throw error;
  }
}

async function pinLibraryGrimoireAction(
  questId: string,
  pinned: boolean,
): Promise<LibraryPinActionResult> {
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
): Promise<LibraryPinActionResult> {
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
): Promise<LibraryPinActionResult> {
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
