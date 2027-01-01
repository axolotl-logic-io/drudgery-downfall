"use server";

import { z } from "zod";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { PASSAGE_ID, type PassageId } from "@/domain/features/passages/passage.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import { GOAL_ID, type GoalId, type UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import { pinPassage, placePinnedPassage } from "@/server/features/passages/passage-pin-writes.ts";

const REQUEST = z.object({
  goalId: GOAL_ID,
  change: pinChange<PassageId>(PASSAGE_ID),
});

type PassagePinRequest = z.infer<typeof REQUEST>;

function changePin(
  user: UserId,
  goalId: GoalId,
  change: PassagePinRequest["change"],
): Promise<PinResult> {
  if (change.kind === "pin") {
    return pinPassage(user, goalId, change.id, change.pinned);
  }
  const { id: passageId, target, edge } = change;
  return placePinnedPassage(user, goalId, { passageId, target, edge });
}

const changePassagePinAction: UserAction<PassagePinRequest> = userAction(
  {
    name: "collection.move-pin",
    schema: REQUEST,
    failed: "passages.pinFailed",
    invalid: "passages.changeProblems.invalid",
  },
  async ({ t, user, record, refuse }, { goalId, change }) => {
    record.at({ passageId: change.id });
    if (change.kind === "pin") {
      record.named(change.pinned ? "collection.pin" : "collection.unpin");
    }
    if ((await changePin(user.id, goalId, change)).kind === "missing") {
      return refuse("missing", t("passages.unavailable"));
    }
    return { kind: "saved" };
  },
);

export { changePassagePinAction };
