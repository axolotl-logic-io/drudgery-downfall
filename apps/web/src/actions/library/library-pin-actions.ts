"use server";

import { z } from "zod";
import { requireUser } from "@/auth/current-user.ts";
import { AppError } from "@/errors/app-error.ts";
import { QUEST_ID } from "@/ids.ts";
import {
  pinLibraryQuest,
  placeLibraryPin,
  setLibraryPinLists,
} from "@/library/library-pin-writes.ts";
import { LIST_ID } from "@/lists/list.ts";
import { PIN_EDGE } from "@/lists/list-pin-layout.ts";
import { ensureLife } from "@/quests/store.ts";
import type {
  LibraryPinActionResult,
  LibraryPinResult,
} from "@/shared/contracts/library-pins.ts";

const PIN_ARGUMENTS = z.object({ questId: QUEST_ID, pinned: z.boolean() });
const PLACE_ARGUMENTS = z
  .object({
    questId: QUEST_ID,
    target: QUEST_ID.optional(),
    edge: PIN_EDGE.optional(),
  })
  .refine(({ target, edge }) => edge === undefined || target !== undefined);
const SHOW_ARGUMENTS = z.object({
  questId: QUEST_ID,
  listIds: LIST_ID.array().nullable(),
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

async function pinLibraryQuestAction(
  questId: string,
  pinned: boolean,
): Promise<LibraryPinActionResult> {
  const user = await requireUser();
  const input = PIN_ARGUMENTS.safeParse({ questId, pinned });
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() =>
    pinLibraryQuest(user.id, input.data.questId, input.data.pinned),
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

async function setLibraryPinListsAction(
  questId: string,
  listIds: readonly string[] | null,
): Promise<LibraryPinActionResult> {
  const user = await requireUser();
  const input = SHOW_ARGUMENTS.safeParse({ questId, listIds });
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() =>
    setLibraryPinLists(user.id, input.data.questId, input.data.listIds),
  );
}

async function prepareLibraryLifeAction(): Promise<void> {
  const user = await requireUser();
  await ensureLife(user.id);
}

export {
  pinLibraryQuestAction,
  placeLibraryPinAction,
  prepareLibraryLifeAction,
  setLibraryPinListsAction,
};
