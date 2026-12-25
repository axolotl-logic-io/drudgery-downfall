"use server";

import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import {
  GRIMOIRE_MEMBERS_COPY,
  PENDING_COPY,
} from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { EMAIL_FIELD } from "@/domain/features/accounts/email.ts";
import type { RemovedPerson } from "@/domain/features/grimoires/membership.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, USER_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { linkOrigin } from "@/server/features/accounts/emailed-link.ts";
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

// Accepts or declines the signed-in user's pending invitation to one grimoire,
// leaving their other invitations pending.
async function answerInvitationAction(request: unknown): Promise<ActionResult> {
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      const answer = ANSWER_REQUEST.safeParse(request).data;
      if (
        answer === undefined ||
        (await answerInvitation(
          user.id,
          answer.grimoireId,
          answer.accept ? "accept" : "decline",
        )) === "missing"
      ) {
        return { kind: "problem", text: PENDING_COPY.failed };
      }
      return { kind: "saved" };
    },
    (text) => ({ kind: "problem", text }),
    PENDING_COPY.unanswered,
  );
}

async function inviteToGrimoireAction(request: unknown): Promise<ActionResult> {
  return await refuseAppError(
    async (): Promise<ActionResult> => {
      const user = await requireUser();
      const input = INVITE_REQUEST.safeParse(request);
      if (!input.success) {
        const isEmail = input.error.issues[0]?.path[0] === "email";
        return {
          kind: "problem",
          text: isEmail
            ? GRIMOIRE_MEMBERS_COPY.invalidEmail
            : GRIMOIRE_COPY.unavailable,
        };
      }
      const invite = input.data;
      const result = await inviteToGrimoire(
        user.id,
        { ...invite, origin: linkOrigin() },
        systemNow(),
      );
      switch (result.kind) {
        case "invited":
        case "unsent":
          return {
            kind: "saved",
            message: GRIMOIRE_MEMBERS_COPY.invitationResult[result.kind](
              invite.email,
            ),
          };
        case "in-grimoire":
          return {
            kind: "problem",
            text: GRIMOIRE_MEMBERS_COPY.inGrimoire(invite.email),
          };
        case "limited":
          return { kind: "problem", text: GRIMOIRE_MEMBERS_COPY.limited };
        case "missing":
          return { kind: "problem", text: GRIMOIRE_COPY.unavailable };
        default:
          return result.kind satisfies never;
      }
    },
    (text) => ({ kind: "problem", text }),
    PASSAGES_COPY.saveFailed,
  );
}

// Someone who leaves the grimoire opens Grimoires, because the grimoire is no
// longer open to them.
async function removeFromGrimoireAction(
  request: unknown,
): Promise<ActionResult<RemovedPerson>> {
  return await refuseAppError(
    async (): Promise<ActionResult<RemovedPerson>> => {
      const user = await requireUser();
      const removal = REMOVE_REQUEST.safeParse(request).data;
      if (removal === undefined) {
        return { kind: "problem", text: GRIMOIRE_MEMBERS_COPY.failed };
      }
      const removed = await removeFromGrimoire(user.id, removal);
      if (removed === "missing") {
        return { kind: "problem", text: GRIMOIRE_MEMBERS_COPY.failed };
      }
      if (removal.person === user.id) {
        return redirect(GRIMOIRES_PATH, RedirectType.replace);
      }
      return { kind: "saved", removed };
    },
    (text) => ({ kind: "problem", text }),
    PASSAGES_COPY.saveFailed,
  );
}

export {
  answerInvitationAction,
  inviteToGrimoireAction,
  removeFromGrimoireAction,
};
