import type { ActionResult, SavedAction } from "@/domain/shared/action-result.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { PENDING_FIELDS } from "@/server/features/goals/pending-invitation-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

type GoalSharing =
  { readonly kind: "private" | "shared" } | { readonly kind: "joined"; readonly owner: string };

interface RemovedPerson extends SavedAction {
  readonly removed: "member" | "invitation";
}

type AnswerInvitation = (request: {
  readonly goalId: GoalId;
  readonly accept: boolean;
}) => Promise<ActionResult>;

// A pending invitee is shown only by the invited address, so inviting reveals
// nothing of an existing account.
interface GoalPerson {
  readonly id: UserId;
  readonly displayName: string;
}

interface GoalPeople {
  readonly owner: GoalPerson;
  readonly members: readonly GoalPerson[];
  readonly invited: readonly GoalPerson[];
}

type PendingGoal = Row<typeof PENDING_FIELDS> & {
  readonly invitedBy: string;
};

export type { AnswerInvitation, GoalPeople, GoalPerson, GoalSharing, PendingGoal, RemovedPerson };
