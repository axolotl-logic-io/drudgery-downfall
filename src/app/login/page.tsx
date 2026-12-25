import type { Metadata } from "next";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { Notice } from "@/components/base/form-message.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

export const metadata: Metadata = {
  title: LOGIN_COPY.title,
};

// The sign-in page, where a private page sends a signed-out visitor
// (src/proxy.ts): their email address alone, for a sign-in link.
// The action reads the destination from the submitted address.
export default async function SignInPage({
  searchParams,
}: PageProps<"/login">): Promise<JSX.Element> {
  const { zotero } = await searchParams;
  return (
    <SignInPanel intro={LOGIN_COPY.intro}>
      {zotero === "signed-out" && (
        <Notice>{ZOTERO_COPY.setup.signedOut}</Notice>
      )}
      <LinkRequestForm action={requestSignInLinkAction} />
    </SignInPanel>
  );
}
