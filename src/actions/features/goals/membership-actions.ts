"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { type InvalidInput, type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { EMAIL_FIELD } from "@/domain/features/accounts/email.ts";
import type { RemovedPerson } from "@/domain/features/goals/membership.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GOAL_ID, USER_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { linkOrigin } from "@/server/features/accounts/emailed-link.ts";
import { answerInvitation } from "@/server/features/goals/invitation-answer-writes.ts";
import { inviteToGoal } from "@/server/features/goals/invitation-writes.ts";
import { removeFromGoal } from "@/server/features/goals/membership-writes.ts";
import { INVITATIONS_PER_HOUR } from "@/shared/constants/goals.ts";
import { GOALS_PATH } from "@/shared/constants/routes.ts";

const ANSWER_REQUEST = z.object({
  goalId: GOAL_ID,
  accept: z.boolean(),
});
const INVITE_REQUEST = z.object({
  goalId: GOAL_ID,
  email: EMAIL_FIELD,
});
const REMOVE_REQUEST = z.object({ goalId: GOAL_ID, person: USER_ID });

const answerInvitationAction: UserAction<z.infer<typeof ANSWER_REQUEST>> = userAction(
  {
    name: "goal.answer-invitation",
    schema: ANSWER_REQUEST,
    failed: "invitations.unanswered",
    invalid: "invitations.failed",
  },
  async ({ t, user, refuse }, { goalId, accept }) => {
    const answer = accept ? "accept" : "decline";
    if ((await answerInvitation(user.id, goalId, answer)).kind === "missing") {
      return refuse("missing", t("invitations.failed"));
    }
    return { kind: "saved" };
  },
);

const inviteToGoalAction: UserAction<z.infer<typeof INVITE_REQUEST>> = userAction(
  {
    name: "goal.invite",
    schema: INVITE_REQUEST,
    failed: "goalMembers.inviteFailed",
    invalid: (t: Translate, error: z.ZodError): InvalidInput =>
      error.issues[0]?.path[0] === "email"
        ? { text: t("goalMembers.invalidEmail"), reason: "invalid-text", field: "email" }
        : { text: t("goal.unavailable"), reason: "invalid-input" },
  },
  async ({ t, user, refuse, now }, invite) => {
    const { email } = invite;
    const result = await inviteToGoal(t, user.id, { ...invite, origin: linkOrigin() }, now);
    switch (result.kind) {
      case "invited":
      case "unsent":
        return {
          kind: "saved",
          message: t(`goalMembers.invitationResult.${result.kind}`, { email }),
        };
      case "in-goal":
        return refuse("duplicate", t("goalMembers.inGoal", { email }), "email");
      case "limited":
        return refuse("limited", t("goalMembers.limited", { max: INVITATIONS_PER_HOUR }));
      case "missing":
        return refuse("missing", t("goal.unavailable"));
      default:
        return result.kind satisfies never;
    }
  },
);

const removeFromGoalAction: UserAction<
  z.infer<typeof REMOVE_REQUEST>,
  ActionResult<RemovedPerson>
> = userAction(
  {
    name: "goal.remove-member",
    schema: REMOVE_REQUEST,
    failed: "goalMembers.removeFailed",
    invalid: "goalMembers.failed",
  },
  async ({ t, user, record, refuse }, removal) => {
    const result = await removeFromGoal(user.id, removal);
    if (result.kind === "missing") {
      return refuse("missing", t("goalMembers.failed"));
    }
    if (removal.person === user.id) {
      record.saved();
      return redirect(GOALS_PATH, RedirectType.replace);
    }
    return result;
  },
);

export { answerInvitationAction, inviteToGoalAction, removeFromGoalAction };
