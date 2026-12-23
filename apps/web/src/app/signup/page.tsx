import type { Metadata } from "next";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link.ts";
import { TextLink } from "@/components/base/typography.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { SIGNUP_COPY } from "@/copy/features/accounts/signup.ts";

export const metadata: Metadata = {
  title: SIGNUP_COPY.title,
};

// Anyone can request email verification to create an account.
export default function SignUpPage(): JSX.Element {
  return (
    <SignInPanel intro={SIGNUP_COPY.intro}>
      <LinkRequestForm action={requestSignInLinkAction} words={LOGIN_COPY} />
      <p className="text-center text-balance text-muted">
        {SIGNUP_COPY.signInPrompt}{" "}
        <TextLink className="whitespace-nowrap" href="/login">
          {SIGNUP_COPY.signInLink}
        </TextLink>
      </p>
    </SignInPanel>
  );
}
