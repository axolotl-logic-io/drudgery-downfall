"use server";

import { z } from "zod";
import { pinAction } from "@/actions/shared/pin-action.ts";
import { GRIMOIRE_ID } from "@/domain/ids.ts";
import { PASSAGE_ID } from "@/domain/passages/passage.ts";
import { PIN_EDGE } from "@/domain/passages/passage-pin-layout.ts";
import type { PinActionResult } from "@/domain/pins.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import {
  pinGrimoire,
  placeGrimoirePin,
  setGrimoirePinPassages,
} from "@/server/db/features/grimoires/grimoire-pin-writes.ts";
import { ensureLife } from "@/server/db/features/grimoires/grimoire-writes.ts";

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

async function pinGrimoireAction(
  questId: string,
  shouldBePinned: boolean,
): Promise<PinActionResult> {
  const user = await requireUser();
  const input = PIN_ARGUMENTS.safeParse({
    questId,
    pinned: shouldBePinned,
  });
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() =>
    pinGrimoire(user.id, input.data.questId, input.data.pinned),
  );
}

async function placeGrimoirePinAction(
  questId: string,
  target?: string,
  edge?: string,
): Promise<PinActionResult> {
  const user = await requireUser();
  const input = PLACE_ARGUMENTS.safeParse({ questId, target, edge });
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() => placeGrimoirePin(user.id, input.data));
}

async function setGrimoirePinPassagesAction(
  questId: string,
  listIds: readonly string[] | null,
): Promise<PinActionResult> {
  const user = await requireUser();
  const input = SHOW_ARGUMENTS.safeParse({ questId, listIds });
  if (!input.success) {
    return { ok: false };
  }
  return await pinAction(() =>
    setGrimoirePinPassages(user.id, input.data.questId, input.data.listIds),
  );
}

async function prepareGrimoiresLifeAction(): Promise<void> {
  const user = await requireUser();
  await ensureLife(user.id);
}

export {
  pinGrimoireAction,
  placeGrimoirePinAction,
  prepareGrimoiresLifeAction,
  setGrimoirePinPassagesAction,
};
