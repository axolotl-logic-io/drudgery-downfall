"use server";

import { z } from "zod";
import { pinAction } from "@/actions/shared/pin-action.ts";
import { PINNED_PASSAGES_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  pinGrimoire,
  placeGrimoirePin,
  setGrimoirePinPassages,
} from "@/server/features/grimoires/grimoire-pin-writes.ts";

const CHANGE = pinChange<GrimoireId>(GRIMOIRE_ID);
const SHOW_ARGUMENTS = z.object({
  grimoireId: GRIMOIRE_ID,
  passageIds: PASSAGE_ID.array().max(PINNED_PASSAGES_MAX).nullable(),
});

// Pins, unpins or moves a grimoire on the user's Grimoires page.
async function changeGrimoirePinAction(change: unknown): Promise<ActionResult> {
  const { data } = CHANGE.safeParse(change);
  if (data === undefined) {
    return { kind: "problem", text: GRIMOIRES_PAGE_COPY.failed };
  }
  return await pinAction(async () => {
    const user = await requireUser();
    if (data.kind === "pin") {
      return await pinGrimoire(user.id, data.id, data.pinned);
    }
    const { id: grimoireId, target, edge } = data;
    return await placeGrimoirePin(user.id, { grimoireId, target, edge });
  }, GRIMOIRES_PAGE_COPY.failed);
}

async function setGrimoirePinPassagesAction(
  grimoireId: string,
  passageIds: readonly string[] | null,
): Promise<ActionResult> {
  const input = SHOW_ARGUMENTS.safeParse({ grimoireId, passageIds }).data;
  if (input === undefined) {
    return { kind: "problem", text: GRIMOIRES_PAGE_COPY.failed };
  }
  return await pinAction(async () => {
    const user = await requireUser();
    return await setGrimoirePinPassages(
      user.id,
      input.grimoireId,
      input.passageIds,
    );
  }, GRIMOIRES_PAGE_COPY.failed);
}

export { changeGrimoirePinAction, setGrimoirePinPassagesAction };
