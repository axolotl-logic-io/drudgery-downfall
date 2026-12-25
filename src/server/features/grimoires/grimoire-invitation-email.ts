import { INVITATION_LINK_LIFETIME_DAYS } from "@/constants/features/grimoires/grimoires.ts";
import type { Translate } from "@/i18n/translate.ts";
import type { EmailMessage } from "@/server/shared/email/email-message.ts";
import { linkEmail } from "@/server/shared/email/link-email.ts";

function grimoireInvitationEmail(
  t: Translate,
  {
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
  },
): EmailMessage {
  const notExpected: string = invitedAccount
    ? t("invitationEmail.notExpected")
    : t("invitationEmail.notExpectedMember");
  return linkEmail({
    to,
    subject: t("invitationEmail.subject", { grimoireName }),
    before: [
      t("invitationEmail.greeting"),
      owner === undefined
        ? t("invitationEmail.intro", { invitedBy, grimoireName })
        : t("invitationEmail.introFromOther", {
            invitedBy,
            owner,
            grimoireName,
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

export { grimoireInvitationEmail };
