"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { pinAction } from "@/actions/shared/pin-action.ts";
import { refuseInput } from "@/actions/shared/refuse-input.ts";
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

async function changePassagePinAction(request: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  const input = REQUEST.safeParse(request);
  if (!input.success) {
    return await refuseInput(
      "passage.move-pin",
      t("passages.changeProblems.invalid"),
    );
  }
  const { grimoireId, change } = input.data;
  const result = await pinAction(
    "passage.move-pin",
    async (record) => {
      const user = await requireUser();
      record.by(user.id);
      record.at({ grimoireId, passageId: change.id });
      if (change.kind === "pin") {
        record.named(change.pinned ? "passage.pin" : "passage.unpin");
        return await pinPassage(user.id, grimoireId, change.id, change.pinned);
      }
      const { id: passageId, target, edge } = change;
      return await placePinnedPassage(user.id, grimoireId, {
        passageId,
        target,
        edge,
      });
    },
    t("passages.pinFailed"),
  );
  if (result.kind === "saved") {
    return result;
  }
  return { kind: "problem", text: result.text ?? t("passages.unavailable") };
}

export { changePassagePinAction };
