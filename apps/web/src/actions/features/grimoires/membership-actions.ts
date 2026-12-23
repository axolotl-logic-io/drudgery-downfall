"use server";

import { z } from "zod";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { EMAIL_FIELD } from "@/domain/features/accounts/email.ts";
import type { GrimoireActionResult } from "@/domain/features/grimoires/grimoire-action.ts";
import type { MembershipResult } from "@/domain/features/grimoires/membership.ts";
import { GRIMOIRE_ID, USER_ID } from "@/domain/shared/ids.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { linkOrigin } from "@/server/features/accounts/emailed-link.ts";
import { answerInvitation } from "@/server/features/grimoires/invitation-answers.ts";
import { inviteToGrimoire } from "@/server/features/grimoires/invitation-writes.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { systemNow } from "@/util/shared/clock.ts";

const ANSWER_REQUEST = z.object({ questId: GRIMOIRE_ID, accept: z.boolean() });

// Accepts or declines the signed-in user's pending invitation to one quest,
// leaving their other invitations pending.
async function answerInvitationAction(
  request: unknown,
): Promise<MembershipResult> {
  const user = await requireUser();
  const parsed = ANSWER_REQUEST.safeParse(request);
  if (!parsed.success) {
    return { kind: "failed" };
  }
  const { questId, accept } = parsed.data;
  let answer: "accept" | "decline" = "decline";
  if (accept) {
    answer = "accept";
  }
  if ((await answerInvitation(user.id, questId, answer)) === "missing") {
    return { kind: "failed" };
  }
  return { kind: "done" };
}

const INVITE_REQUEST = z.object({ questId: GRIMOIRE_ID, email: EMAIL_FIELD });
const REMOVE_REQUEST = z.object({ questId: GRIMOIRE_ID, person: USER_ID });

async function inviteToGrimoireAction(
  request: unknown,
): Promise<GrimoireActionResult> {
  const user = await requireUser();
  const invite = INVITE_REQUEST.safeParse(request).data;
  if (invite === undefined) {
    return { kind: "problem", text: GRIMOIRE_MEMBERS_COPY.invalidEmail };
  }
  const result = await inviteToGrimoire(
    user.id,
    {
      ...invite,
      origin: linkOrigin(),
    },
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
    case "in-quest":
      return {
        kind: "problem",
        text: GRIMOIRE_MEMBERS_COPY.inGrimoire(invite.email),
      };
    case "limited":
      return { kind: "problem", text: GRIMOIRE_MEMBERS_COPY.limited };
    case "not-found":
      return { kind: "problem", text: GRIMOIRE_MEMBERS_COPY.notFound };
    default:
      return result satisfies never;
  }
}

async function removeFromGrimoireAction(
  request: unknown,
): Promise<GrimoireActionResult> {
  const user = await requireUser();
  const remove = REMOVE_REQUEST.safeParse(request).data;
  if (
    remove === undefined ||
    (await removeFromGrimoire(user.id, remove)) === "missing"
  ) {
    return { kind: "problem", text: GRIMOIRE_MEMBERS_COPY.failed };
  }
  return { kind: "saved", message: GRIMOIRE_MEMBERS_COPY.removed };
}

export {
  answerInvitationAction,
  inviteToGrimoireAction,
  removeFromGrimoireAction,
};
