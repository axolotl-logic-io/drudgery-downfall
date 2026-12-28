import { and, eq, gt, type SQL } from "drizzle-orm";
import { hexSha256 } from "@/server/shared/crypto.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";

/** Matches the invitation whose emailed link has this token and still works. */
function invitationWithLink(token: string, now: Date): SQL | undefined {
  return and(
    eq(grimoireInvitations.tokenHash, hexSha256(token)),
    gt(grimoireInvitations.linkExpiresAt, now),
  );
}

export { invitationWithLink };
