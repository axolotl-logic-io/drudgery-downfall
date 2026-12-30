"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { type InvalidInput, type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { EMAIL_FIELD } from "@/domain/features/accounts/email.ts";
import type { RemovedPerson } from "@/domain/features/grimoires/membership.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, USER_ID } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { linkOrigin } from "@/server/features/accounts/emailed-link.ts";
import { answerInvitation } from "@/server/features/grimoires/invitation-answer-writes.ts";
import { inviteToGrimoire } from "@/server/features/grimoires/invitation-writes.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { INVITATIONS_PER_HOUR } from "@/shared/constants/grimoires.ts";
import { GRIMOIRES_PATH } from "@/shared/constants/routes.ts";

const ANSWER_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  accept: z.boolean(),
});
const INVITE_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  email: EMAIL_FIELD,
});
const REMOVE_REQUEST = z.object({ grimoireId: GRIMOIRE_ID, person: USER_ID });

const answerInvitationAction: UserAction<z.infer<typeof ANSWER_REQUEST>> = userAction(
  {
    name: "grimoire.answer-invitation",
    schema: ANSWER_REQUEST,
    failed: "invitations.unanswered",
    invalid: "invitations.failed",
  },
  async ({ t, user, refuse }, { grimoireId, accept }) => {
    const answer = accept ? "accept" : "decline";
    if ((await answerInvitation(user.id, grimoireId, answer)) === "missing") {
      return refuse("missing", t("invitations.failed"));
    }
    return { kind: "saved" };
  },
);

const inviteToGrimoireAction: UserAction<z.infer<typeof INVITE_REQUEST>> = userAction(
  {
    name: "grimoire.invite",
    schema: INVITE_REQUEST,
    failed: "grimoireMembers.inviteFailed",
    invalid: (t: Translate, error: z.ZodError): InvalidInput =>
      error.issues[0]?.path[0] === "email"
        ? { text: t("grimoireMembers.invalidEmail"), reason: "invalid-text", field: "email" }
        : { text: t("grimoire.unavailable"), reason: "invalid-input" },
  },
  async ({ t, user, refuse, now }, invite) => {
    const { email } = invite;
    const result = await inviteToGrimoire(t, user.id, { ...invite, origin: linkOrigin() }, now);
    switch (result.kind) {
      case "invited":
      case "unsent":
        return {
          kind: "saved",
          message: t(`grimoireMembers.invitationResult.${result.kind}`, { email }),
        };
      case "in-grimoire":
        return refuse("duplicate", t("grimoireMembers.inGrimoire", { email }));
      case "limited":
        return refuse("limited", t("grimoireMembers.limited", { max: INVITATIONS_PER_HOUR }));
      case "missing":
        return refuse("missing", t("grimoire.unavailable"));
      default:
        return result.kind satisfies never;
    }
  },
);

const removeFromGrimoireAction: UserAction<
  z.infer<typeof REMOVE_REQUEST>,
  ActionResult<RemovedPerson>
> = userAction(
  {
    name: "grimoire.remove-member",
    schema: REMOVE_REQUEST,
    failed: "grimoireMembers.removeFailed",
    invalid: "grimoireMembers.failed",
  },
  async ({ t, user, record, refuse }, removal) => {
    const removed = await removeFromGrimoire(user.id, removal);
    if (removed === "missing") {
      return refuse("missing", t("grimoireMembers.failed"));
    }
    if (removal.person === user.id) {
      record.saved();
      return redirect(GRIMOIRES_PATH, RedirectType.replace);
    }
    return { kind: "saved", removed };
  },
);

export { answerInvitationAction, inviteToGrimoireAction, removeFromGrimoireAction };
