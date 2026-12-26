"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { pinAction } from "@/actions/shared/pin-action.ts";
import { refuseInput } from "@/actions/shared/refuse-input.ts";
import { PINNED_PASSAGES_MAX } from "@/constants/features/grimoires/grimoires.ts";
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

async function changeGrimoirePinAction(change: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  const { data } = CHANGE.safeParse(change);
  if (data === undefined) {
    return await refuseInput("grimoire.move-pin", t("grimoiresPage.failed"));
  }
  return await pinAction(
    "grimoire.move-pin",
    async (record) => {
      const user = await requireUser();
      record.by(user.id);
      record.at({ grimoireId: data.id });
      if (data.kind === "pin") {
        record.named(data.pinned ? "grimoire.pin" : "grimoire.unpin");
        return await pinGrimoire(user.id, data.id, data.pinned);
      }
      const { id: grimoireId, target, edge } = data;
      return await placeGrimoirePin(user.id, { grimoireId, target, edge });
    },
    t("grimoiresPage.failed"),
  );
}

async function setGrimoirePinPassagesAction(
  grimoireId: string,
  passageIds: readonly string[] | null,
): Promise<ActionResult> {
  const t = await getTranslations();
  const input = SHOW_ARGUMENTS.safeParse({ grimoireId, passageIds }).data;
  if (input === undefined) {
    return await refuseInput(
      "grimoire.choose-pinned-passages",
      t("grimoiresPage.failed"),
    );
  }
  return await pinAction(
    "grimoire.choose-pinned-passages",
    async (record) => {
      const user = await requireUser();
      record.by(user.id);
      record.at({ grimoireId: input.grimoireId });
      return await setGrimoirePinPassages(
        user.id,
        input.grimoireId,
        input.passageIds,
      );
    },
    t("grimoiresPage.failed"),
  );
}

export { changeGrimoirePinAction, setGrimoirePinPassagesAction };
