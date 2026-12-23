// What the membership writes, their Server Actions, the copy and the browser
// share about grimoire membership and invitations. The browser imports this
// module, so it imports nothing server-only.

import type {
  ActionProblem,
  SavedAction,
} from "@/domain/shared/action-result.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { PENDING_FIELDS } from "@/server/features/grimoires/pending-invitation-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

// How a grimoire is shared, as the user it is open to sees it: their own, with
// no members; their own, with members; or someone else's, which they are a
// member of, named by its owner's display name.
type GrimoireSharing =
  | { readonly kind: "private" | "shared" }
  | { readonly kind: "joined"; readonly owner: string };

// What an answer to an invitation did. A problem says whether the invitation
// is gone, so there is nothing left to answer, or can still be answered.
type AnswerInvitationResult =
  SavedAction | (ActionProblem & { readonly isGone?: true });

// Answers the signed-in user's invitation to one grimoire.
type AnswerInvitation = (request: {
  readonly grimoireId: GrimoireId;
  readonly accept: boolean;
}) => Promise<AnswerInvitationResult>;

// A person as others in a grimoire see them: their name, or their email address
// when they have given no name, as message authors are shown for display. A
// pending invitee is shown only by the address they were invited at, so
// inviting reveals nothing of an existing account, not even whether there is
// one.
interface GrimoirePerson {
  readonly id: UserId;
  readonly displayName: string;
}

// Who a grimoire is open to, and who is invited to it, as someone it is open to
// sees them.
interface GrimoirePeople {
  readonly owner: GrimoirePerson;
  // Accepted members, in the order they joined.
  readonly members: readonly (GrimoirePerson & { readonly joinedAt: Date })[];
  // Pending invitations, oldest first.
  readonly invited: readonly (GrimoirePerson & { readonly invitedAt: Date })[];
}

// A grimoire the user is invited to and hasn't accepted, as Pending lists it:
// the grimoire's name and who invited them, and nothing else of the grimoire.
type PendingGrimoire = Row<typeof PENDING_FIELDS> & {
  // The inviter's display name, or undefined if their account is gone.
  readonly invitedBy: string | undefined;
};

export type {
  AnswerInvitation,
  AnswerInvitationResult,
  GrimoirePeople,
  GrimoirePerson,
  GrimoireSharing,
  PendingGrimoire,
};
