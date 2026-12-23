"use server";

import { z } from "zod";
import { pinAction } from "@/actions/shared/pin-action.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import type { PinActionResult } from "@/domain/shared/pins.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  pinGrimoire,
  placeGrimoirePin,
  setGrimoirePinPassages,
} from "@/server/features/grimoires/grimoire-pin-writes.ts";
import { ensureLife } from "@/server/features/grimoires/grimoire-writes.ts";

const MAX_PINNED_PASSAGES = 200;

const CHANGE = pinChange<GrimoireId>(GRIMOIRE_ID);
const SHOW_ARGUMENTS = z.object({
  questId: GRIMOIRE_ID,
  listIds: PASSAGE_ID.array().max(MAX_PINNED_PASSAGES).nullable(),
});

// Pins, unpins or moves a grimoire on the user's Grimoires page.
async function changeGrimoirePinAction(
  change: unknown,
): Promise<PinActionResult> {
  const user = await requireUser();
  const input = CHANGE.safeParse(change);
  if (!input.success) {
    return { ok: false };
  }
  const { data } = input;
  return await pinAction(() => {
    if (data.kind === "pin") {
      return pinGrimoire(user.id, data.id, data.pinned);
    }
    const { id: questId, target, edge } = data;
    return placeGrimoirePin(user.id, { questId, target, edge });
  });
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
  changeGrimoirePinAction,
  prepareGrimoiresLifeAction,
  setGrimoirePinPassagesAction,
};
