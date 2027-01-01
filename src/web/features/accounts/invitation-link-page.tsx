import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { Notice } from "@/web/base/form-message.tsx";
import { ContinueForm } from "@/web/features/accounts/continue-form.tsx";
import { SignInPanel } from "@/web/features/accounts/sign-in-panel.tsx";

/** What an emailed invitation to a goal opens. */
function InvitationLinkPage({
  invitation: { invitedBy, goalName, inviteeEmail },
  isForOtherAccount,
  token,
  signup,
}: {
  readonly invitation: {
    readonly invitedBy: string;
    readonly goalName: string;
    readonly inviteeEmail: string;
  };
  /** Someone else is signed in here. */
  readonly isForOtherAccount: boolean;
} & Pick<ComponentProps<typeof ContinueForm>, "signup" | "token">): JSX.Element {
  const t = useTranslations();
  const intro = t("invitationLink.intro", { invitedBy, goalName });
  return (
    <SignInPanel intro={signup === undefined ? intro : `${intro} ${t("linkPage.signupIntro")}`}>
      {isForOtherAccount && (
        <Notice>{t("invitationLink.otherAccount", { email: inviteeEmail })}</Notice>
      )}
      <ContinueForm destination={undefined} isInvitation={true} signup={signup} token={token} />
    </SignInPanel>
  );
}

export { InvitationLinkPage };
