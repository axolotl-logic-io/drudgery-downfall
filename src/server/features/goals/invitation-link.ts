import { and, eq, gt, type SQL } from "drizzle-orm";
import { hexSha256 } from "@/server/shared/crypto.ts";
import { goalInvitations } from "@/server/shared/db/tables/goal-members.ts";

/** Matches the invitation whose emailed link has this token and still works. */
function invitationWithLink(token: string, now: Date): SQL | undefined {
  return and(
    eq(goalInvitations.tokenHash, hexSha256(token)),
    gt(goalInvitations.linkExpiresAt, now),
  );
}

export { invitationWithLink };
