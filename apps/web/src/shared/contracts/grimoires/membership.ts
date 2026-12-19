// What the membership store, its Server Actions, the copy and the browser
// share about quest membership and invitations. The browser imports this
// module, so it imports nothing server-only.

import type { GrimoireStatus } from "@/shared/domain/grimoires/grimoire-status.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";

// How long an invitation's emailed acceptance link works.
const INVITATION_LINK_LIFETIME_DAYS = 7;
// How many invitations one person may send in an hour, across every quest.
const INVITATIONS_PER_HOUR = 20;

// How a quest is shared, as the user it is open to sees it: their own,
// with no members; their own, with members; or someone else's, which they
// are a member of, named by its owner's display name.
type GrimoireSharing =
  | { readonly kind: "private" | "shared" }
  | { readonly kind: "joined"; readonly owner: string };

// What a removal or an answer to an invitation did: done, or nothing,
// because whoever or whatever it named was already gone.
interface MembershipResult {
  readonly kind: "done" | "failed";
}

// Answers the signed-in user's invitation to one quest.
type AnswerInvitation = (request: {
  readonly questId: GrimoireId;
  readonly accept: boolean;
}) => Promise<MembershipResult>;

// A person as others in a quest see them: their name, or their email
// address when they have given no name, as message authors are shown
// for display. A pending invitee is shown only by the
// address they were invited at, so inviting reveals nothing of an
// existing account, not even whether there is one.
interface GrimoirePerson {
  readonly id: UserId;
  readonly displayName: string;
}

// Who a quest is open to, and who is invited to it, as someone it is open
// to sees them.
interface GrimoirePeople {
  readonly owner: GrimoirePerson;
  // Accepted members, in the order they joined.
  readonly members: readonly (GrimoirePerson & { readonly joinedAt: Date })[];
  // Pending invitations, oldest first.
  readonly invited: readonly (GrimoirePerson & { readonly invitedAt: Date })[];
}

// A quest the user is invited to and hasn't accepted, as Pending lists it:
// the quest's name and who invited them, and nothing else of the quest.
interface PendingGrimoire {
  readonly questId: GrimoireId;
  readonly name: string;
  // Its status, the Quests tab it moves to once accepted.
  readonly status: GrimoireStatus;
  // The inviter's display name, or undefined if their account is gone.
  readonly invitedBy: string | undefined;
  readonly invitedAt: Date;
}

export type {
  AnswerInvitation,
  GrimoirePeople,
  GrimoirePerson,
  GrimoireSharing,
  MembershipResult,
  PendingGrimoire,
};
export { INVITATION_LINK_LIFETIME_DAYS, INVITATIONS_PER_HOUR };
