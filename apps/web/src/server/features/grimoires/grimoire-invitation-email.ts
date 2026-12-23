// The email that invites someone to a grimoire, holding its acceptance link, in
// Vellum's voice, as plain text and as simple HTML.

import { GRIMOIRE_INVITATION_EMAIL_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type { EmailMessage } from "@/server/shared/email/email-message.ts";
import { linkEmail } from "@/server/shared/email/link-email.ts";

// The email to `to` inviting them to the grimoire named grimoireName, from
// invitedBy, holding the acceptance link at url, sent once per
// idempotencyKey. It names the grimoire's owner when someone else invites,
// and says when an account was set aside for the address, since an
// invitation to an address with no account creates one.
function grimoireInvitationEmail({
  to,
  url,
  grimoireName,
  invitedBy,
  owner,
  invitedAccount,
  idempotencyKey,
}: {
  readonly to: string;
  readonly url: string;
  readonly grimoireName: string;
  readonly invitedBy: string;
  readonly owner: string | undefined;
  readonly invitedAccount: boolean;
  readonly idempotencyKey: string;
}): EmailMessage {
  const copy = GRIMOIRE_INVITATION_EMAIL_COPY;
  const { notExpected: setAside, notExpectedMember } = copy;
  const notExpected: string = invitedAccount ? setAside : notExpectedMember;
  return linkEmail({
    to,
    subject: copy.subject(grimoireName),
    before: [copy.greeting, copy.intro({ invitedBy, owner, grimoireName })],
    url,
    linkText: copy.linkText,
    after: [copy.expiry, copy.pending, notExpected],
    signOff: copy.signOff,
    signature: copy.signature,
    idempotencyKey,
  });
}

export { grimoireInvitationEmail };
