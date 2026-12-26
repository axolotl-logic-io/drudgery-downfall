"use server";

import { RedirectType, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { INVITATIONS_PER_HOUR } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { EMAIL_FIELD } from "@/domain/features/accounts/email.ts";
import type { RemovedPerson } from "@/domain/features/grimoires/membership.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, USER_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { linkOrigin } from "@/server/features/accounts/emailed-link.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { answerInvitation } from "@/server/features/grimoires/invitation-answer-writes.ts";
import { inviteToGrimoire } from "@/server/features/grimoires/invitation-writes.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { systemNow } from "@/util/shared/clock.ts";

const ANSWER_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  accept: z.boolean(),
});
const INVITE_REQUEST = z.object({
  grimoireId: GRIMOIRE_ID,
  email: EMAIL_FIELD,
});
const REMOVE_REQUEST = z.object({ grimoireId: GRIMOIRE_ID, person: USER_ID });

async function answerInvitationAction(request: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(
        "grimoire.answer-invitation",
        async (record): Promise<ActionResult> => {
          const user = await requireUser();
          record.by(user.id);
          const answer = ANSWER_REQUEST.safeParse(request).data;
          if (answer === undefined) {
            record.refused("invalid-input");
            return { kind: "problem", text: t("invitations.failed") };
          }
          const { grimoireId, accept } = answer;
          record.at({ grimoireId });
          const outcome = await answerInvitation(
            user.id,
            grimoireId,
            accept ? "accept" : "decline",
          );
          if (outcome === "missing") {
            record.refused("missing");
            return { kind: "problem", text: t("invitations.failed") };
          }
          return { kind: "saved" };
        },
      ),
    (text) => ({ kind: "problem", text }),
    t("invitations.unanswered"),
  );
}

async function inviteToGrimoireAction(request: unknown): Promise<ActionResult> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction("grimoire.invite", async (record): Promise<ActionResult> => {
        const user = await requireUser();
        record.by(user.id);
        const input = INVITE_REQUEST.safeParse(request);
        if (!input.success) {
          const isEmail = input.error.issues[0]?.path[0] === "email";
          record.refused(isEmail ? "invalid-text" : "invalid-input");
          return {
            kind: "problem",
            text: isEmail
              ? t("grimoireMembers.invalidEmail")
              : t("grimoire.unavailable"),
          };
        }
        const invite = input.data;
        record.at({ grimoireId: invite.grimoireId });
        const result = await inviteToGrimoire(
          t,
          user.id,
          { ...invite, origin: linkOrigin() },
          systemNow(),
        );
        switch (result.kind) {
          case "invited":
          case "unsent":
            return {
              kind: "saved",
              message: t(`grimoireMembers.invitationResult.${result.kind}`, {
                email: invite.email,
              }),
            };
          case "in-grimoire":
            record.refused("duplicate");
            return {
              kind: "problem",
              text: t("grimoireMembers.inGrimoire", { email: invite.email }),
            };
          case "limited":
            record.refused("limited");
            return {
              kind: "problem",
              text: t("grimoireMembers.limited", { max: INVITATIONS_PER_HOUR }),
            };
          case "missing":
            record.refused("missing");
            return { kind: "problem", text: t("grimoire.unavailable") };
          default:
            return result.kind satisfies never;
        }
      }),
    (text) => ({ kind: "problem", text }),
    t("grimoireMembers.inviteFailed"),
  );
}

async function removeFromGrimoireAction(
  request: unknown,
): Promise<ActionResult<RemovedPerson>> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(
        "grimoire.remove-member",
        async (record): Promise<ActionResult<RemovedPerson>> => {
          const user = await requireUser();
          record.by(user.id);
          const removal = REMOVE_REQUEST.safeParse(request).data;
          if (removal === undefined) {
            record.refused("invalid-input");
            return { kind: "problem", text: t("grimoireMembers.failed") };
          }
          record.at({ grimoireId: removal.grimoireId });
          const removed = await removeFromGrimoire(user.id, removal);
          if (removed === "missing") {
            record.refused("missing");
            return { kind: "problem", text: t("grimoireMembers.failed") };
          }
          if (removal.person === user.id) {
            record.saved();
            return redirect(GRIMOIRES_PATH, RedirectType.replace);
          }
          return { kind: "saved", removed };
        },
      ),
    (text) => ({ kind: "problem", text }),
    t("grimoireMembers.removeFailed"),
  );
}

export {
  answerInvitationAction,
  inviteToGrimoireAction,
  removeFromGrimoireAction,
};
