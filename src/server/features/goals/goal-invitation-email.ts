import type { Translate } from "@/i18n/translate.ts";
import type { EmailMessage } from "@/server/shared/email/email-message.ts";
import { linkEmail } from "@/server/shared/email/link-email.ts";
import { INVITATION_LINK_LIFETIME_DAYS } from "@/shared/constants/goals.ts";

function goalInvitationEmail(
  t: Translate,
  {
    to,
    url,
    goalName,
    invitedBy,
    owner,
    invitedAccount,
    idempotencyKey,
  }: {
    readonly to: string;
    readonly url: string;
    readonly goalName: string;
    readonly invitedBy: string;
    readonly owner: string | undefined;
    readonly invitedAccount: boolean;
    readonly idempotencyKey: string;
  },
): EmailMessage {
  const notExpected: string = invitedAccount
    ? t("invitationEmail.notExpected")
    : t("invitationEmail.notExpectedMember");
  return linkEmail({
    to,
    subject: t("invitationEmail.subject", { goalName }),
    before: [
      t("invitationEmail.greeting"),
      owner === undefined
        ? t("invitationEmail.intro", { invitedBy, goalName })
        : t("invitationEmail.introFromOther", {
            invitedBy,
            owner,
            goalName,
          }),
    ],
    url,
    linkText: t("invitationEmail.linkText"),
    after: [
      t("invitationEmail.expiry", { days: INVITATION_LINK_LIFETIME_DAYS }),
      t("invitationEmail.pending"),
      notExpected,
    ],
    signOff: t("invitationEmail.signOff"),
    signature: t("emailSender.name"),
    idempotencyKey,
  });
}

export { goalInvitationEmail };
