import type { Metadata } from "next";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/accounts/request-sign-in-link.ts";
import { LinkRequestForm } from "@/client/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/server/views/accounts/sign-in-panel.tsx";
import { LOGIN_COPY } from "@/shared/presentation/copy/login.ts";
import { TextLink } from "@/shared/presentation/ui/typography.tsx";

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
      <p className="text-balance text-center text-muted">
        {LOGIN_COPY.signUpPrompt}{" "}
        <TextLink className="whitespace-nowrap" href="/signup">
          {LOGIN_COPY.signUpLink}
        </TextLink>
      </p>
    </SignInPanel>
  );
}
