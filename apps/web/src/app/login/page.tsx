import type { Metadata } from "next";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { TextLink } from "@/components/base/typography.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import { SIGN_UP_PATH } from "@/constants/shared/routes.ts";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";

export const metadata: Metadata = {
  title: LOGIN_COPY.title,
};

// The sign-in page, which every page shows to a signed-out visitor: their
// email address alone, for a sign-in link, and a link to the sign-up page.
// The action reads the destination from the submitted address.
export default function SignInPage(): JSX.Element {
  return (
    <SignInPanel intro={LOGIN_COPY.intro}>
      <LinkRequestForm action={requestSignInLinkAction} words={LOGIN_COPY} />
      <p className="text-center text-balance text-muted">
        {LOGIN_COPY.signUpPrompt}{" "}
        <TextLink className="whitespace-nowrap" href={SIGN_UP_PATH}>
          {LOGIN_COPY.signUpLink}
        </TextLink>
      </p>
    </SignInPanel>
  );
}
