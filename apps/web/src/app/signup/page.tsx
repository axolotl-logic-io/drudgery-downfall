import type { Metadata } from "next";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/accounts/request-sign-in-link.ts";
import { LinkRequestForm } from "@/client/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/server/views/accounts/sign-in-panel.tsx";
import { LOGIN_COPY } from "@/shared/presentation/copy/login.ts";
import { SIGNUP_COPY } from "@/shared/presentation/copy/signup.ts";
import { TextLink } from "@/shared/presentation/ui/typography.tsx";

export const metadata: Metadata = {
  title: SIGNUP_COPY.title,
};

// Anyone can request email verification to create an account.
export default function SignUpPage(): JSX.Element {
  return (
    <SignInPanel intro={SIGNUP_COPY.intro}>
      <LinkRequestForm action={requestSignInLinkAction} words={LOGIN_COPY} />
      <p className="text-balance text-center text-muted">
        {SIGNUP_COPY.signInPrompt}{" "}
        <TextLink className="whitespace-nowrap" href="/login">
          {SIGNUP_COPY.signInLink}
        </TextLink>
      </p>
    </SignInPanel>
  );
}
