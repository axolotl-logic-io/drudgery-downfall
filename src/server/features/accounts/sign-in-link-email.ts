import { SIGN_IN_LINK_MINUTES } from "@/constants/features/accounts/accounts.ts";
import type { Translate } from "@/i18n/translate.ts";
import type { EmailMessage } from "@/server/shared/email/email-message.ts";
import { linkEmail } from "@/server/shared/email/link-email.ts";

function signInLinkEmail(
  t: Translate,
  {
    to,
    url,
    idempotencyKey,
  }: {
    readonly to: string;
    readonly url: string;
    readonly idempotencyKey: string;
  },
): EmailMessage {
  return linkEmail({
    to,
    subject: t("loginEmail.subject"),
    before: [t("loginEmail.greeting"), t("loginEmail.intro")],
    url,
    linkText: t("loginEmail.linkText"),
    after: [t("loginEmail.expiry", { minutes: SIGN_IN_LINK_MINUTES })],
    signOff: t("loginEmail.signOff"),
    signature: t("emailSender.name"),
    idempotencyKey,
  });
}

export { signInLinkEmail };
