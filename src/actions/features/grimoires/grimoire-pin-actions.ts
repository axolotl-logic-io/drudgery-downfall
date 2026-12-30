"use server";

import { z } from "zod";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import { GRIMOIRE_ID, type GrimoireId, type UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import {
  pinGrimoire,
  placeGrimoirePin,
  setGrimoirePinPassages,
} from "@/server/features/grimoires/grimoire-pin-writes.ts";
import { PINNED_PASSAGES_MAX } from "@/shared/constants/grimoires.ts";

const CHANGE = pinChange<GrimoireId>(GRIMOIRE_ID);
const PASSAGES_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  passageIds: PASSAGE_ID.array().max(PINNED_PASSAGES_MAX).readonly(),
});

type GrimoirePinChange = z.infer<typeof CHANGE>;

function changePin(user: UserId, change: GrimoirePinChange): Promise<PinResult> {
  if (change.kind === "pin") {
    return pinGrimoire(user, change.id, change.pinned);
  }
  const { id: grimoireId, target, edge } = change;
  return placeGrimoirePin(user, { grimoireId, target, edge });
}

const changeGrimoirePinAction: UserAction<GrimoirePinChange> = userAction(
  { name: "grimoire.move-pin", schema: CHANGE, failed: "grimoiresPage.failed" },
  async ({ t, user, record, refuse }, change) => {
    record.at({ grimoireId: change.id });
    if (change.kind === "pin") {
      record.named(change.pinned ? "grimoire.pin" : "grimoire.unpin");
    }
    if ((await changePin(user.id, change)).kind === "missing") {
      return refuse("missing", t("grimoiresPage.failed"));
    }
    return { kind: "saved" };
  },
);

const setGrimoirePinPassagesAction: UserAction<z.infer<typeof PASSAGES_REQUEST>> = userAction(
  {
    name: "grimoire.choose-pinned-passages",
    schema: PASSAGES_REQUEST,
    failed: "grimoiresPage.failed",
  },
  async ({ t, user, refuse }, { grimoireId, passageIds }) => {
    if ((await setGrimoirePinPassages(user.id, grimoireId, passageIds)).kind === "missing") {
      return refuse("missing", t("grimoiresPage.failed"));
    }
    return { kind: "saved" };
  },
);

export { changeGrimoirePinAction, setGrimoirePinPassagesAction };
