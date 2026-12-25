"use server";

import { getTranslations } from "next-intl/server";
import { pinAction } from "@/actions/shared/pin-action.ts";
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
    return { kind: "problem", text: t("home.pinFailed") };
  }
  return await pinAction(async () => {
    const user = await requireUser();
    return await changeHomePins(user.id, input);
  }, t("home.pinFailed"));
}

export { changeHomePinAction };
