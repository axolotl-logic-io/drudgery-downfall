"use server";

import { getTranslations } from "next-intl/server";
import { pinAction } from "@/actions/shared/pin-action.ts";
import { refuseInput } from "@/actions/shared/refuse-input.ts";
import { HOME_WIDGET } from "@/domain/features/home/home-pins.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { changeHomePins } from "@/server/features/home/home-pin-writes.ts";

const CHANGE = pinChange(HOME_WIDGET);

async function changeHomePinAction(change: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  const input = CHANGE.safeParse(change).data;
  if (input === undefined) {
    return await refuseInput("home.move-pin", t("home.pinFailed"));
  }
  return await pinAction(
    "home.move-pin",
    async (record) => {
      const user = await requireUser();
      record.by(user.id);
      if (input.kind === "pin") {
        record.named(input.pinned ? "home.pin" : "home.unpin");
      }
      return await changeHomePins(user.id, input);
    },
    t("home.pinFailed"),
  );
}

export { changeHomePinAction };
