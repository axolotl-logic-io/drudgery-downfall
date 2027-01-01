"use server";

import { z } from "zod";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import { GOAL_ID, type GoalId, type UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import {
  pinGoal,
  placeGoalPin,
  setGoalPinPassages,
} from "@/server/features/goals/goal-pin-writes.ts";
import { PINNED_PASSAGES_MAX } from "@/shared/constants/goals.ts";

const CHANGE = pinChange<GoalId>(GOAL_ID);
const PASSAGES_REQUEST = z.object({
  goalId: GOAL_ID,
  passageIds: PASSAGE_ID.array().max(PINNED_PASSAGES_MAX).readonly(),
});

type GoalPinChange = z.infer<typeof CHANGE>;

function changePin(user: UserId, change: GoalPinChange): Promise<PinResult> {
  if (change.kind === "pin") {
    return pinGoal(user, change.id, change.pinned);
  }
  const { id: goalId, target, edge } = change;
  return placeGoalPin(user, { goalId, target, edge });
}

const changeGoalPinAction: UserAction<GoalPinChange> = userAction(
  { name: "goal.move-pin", schema: CHANGE, failed: "goalsPage.failed" },
  async ({ t, user, record, refuse }, change) => {
    record.at({ goalId: change.id });
    if (change.kind === "pin") {
      record.named(change.pinned ? "goal.pin" : "goal.unpin");
    }
    if ((await changePin(user.id, change)).kind === "missing") {
      return refuse("missing", t("goalsPage.failed"));
    }
    return { kind: "saved" };
  },
);

const setGoalPinPassagesAction: UserAction<z.infer<typeof PASSAGES_REQUEST>> = userAction(
  {
    name: "goal.choose-shown-collections",
    schema: PASSAGES_REQUEST,
    failed: "goalsPage.failed",
  },
  async ({ t, user, refuse }, { goalId, passageIds }) => {
    if ((await setGoalPinPassages(user.id, goalId, passageIds)).kind === "missing") {
      return refuse("missing", t("goalsPage.failed"));
    }
    return { kind: "saved" };
  },
);

export { changeGoalPinAction, setGoalPinPassagesAction };
