"use server";

import type { z } from "zod";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { HOME_WIDGET } from "@/domain/features/home/home-pins.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import { changeHomePins } from "@/server/features/home/home-pin-writes.ts";

const CHANGE = pinChange(HOME_WIDGET);

const changeHomePinAction: UserAction<z.infer<typeof CHANGE>> = userAction(
  { name: "home.move-pin", schema: CHANGE, failed: "home.pinFailed" },
  async ({ t, user, record, refuse }, change) => {
    if (change.kind === "pin") {
      record.named(change.pinned ? "home.pin" : "home.unpin");
    }
    if ((await changeHomePins(user.id, change)).kind === "missing") {
      return refuse("missing", t("home.pinFailed"));
    }
    return { kind: "saved" };
  },
);

export { changeHomePinAction };
