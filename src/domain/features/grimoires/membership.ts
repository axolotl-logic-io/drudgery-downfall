import type {
  ActionResult,
  SavedAction,
} from "@/domain/shared/action-result.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { PENDING_FIELDS } from "@/server/features/grimoires/pending-invitation-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

type GrimoireSharing =
  | { readonly kind: "private" | "shared" }
  | { readonly kind: "joined"; readonly owner: string };

interface RemovedPerson extends SavedAction {
  readonly removed: "member" | "invitation";
}

type AnswerInvitation = (request: {
  readonly grimoireId: GrimoireId;
  readonly accept: boolean;
}) => Promise<ActionResult>;

// A pending invitee is shown only by the invited address, so inviting reveals
// nothing of an existing account.
interface GrimoirePerson {
  readonly id: UserId;
  readonly displayName: string;
}

interface GrimoirePeople {
  readonly owner: GrimoirePerson;
  readonly members: readonly GrimoirePerson[];
  readonly invited: readonly GrimoirePerson[];
}

type PendingGrimoire = Row<typeof PENDING_FIELDS> & {
  readonly invitedBy: string;
};

export type {
  AnswerInvitation,
  GrimoirePeople,
  GrimoirePerson,
  GrimoireSharing,
  PendingGrimoire,
  RemovedPerson,
};
