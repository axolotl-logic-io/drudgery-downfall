import type { Metadata } from "next";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";

export const metadata: Metadata = {
  title: LOGIN_COPY.title,
};

// The sign-in page, which every page shows to a signed-out visitor: their
// email address alone, for a sign-in link.
// The action reads the destination from the submitted address.
export default function SignInPage(): JSX.Element {
  return (
    <SignInPanel intro={LOGIN_COPY.intro}>
      <LinkRequestForm action={requestSignInLinkAction} />
    </SignInPanel>
  );
}
