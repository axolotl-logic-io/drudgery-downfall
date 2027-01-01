import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { LinkRequestForm } from "@/web/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/web/features/accounts/sign-in-panel.tsx";

function SignInPage(): JSX.Element {
  const t = useTranslations();
  return (
    <SignInPanel intro={t("login.intro")}>
      <LinkRequestForm action={requestSignInLinkAction} />
    </SignInPanel>
  );
}

export { SignInPage };
