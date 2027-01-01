import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import type { ZoteroOutcome } from "@/domain/features/zotero/zotero-setup.ts";
import { Notice } from "@/web/base/form-message.tsx";
import { LinkRequestForm } from "@/web/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/web/features/accounts/sign-in-panel.tsx";

function SignInPage({
  zoteroOutcome,
}: {
  readonly zoteroOutcome: ZoteroOutcome | undefined;
}): JSX.Element {
  const t = useTranslations();
  return (
    <SignInPanel intro={t("login.intro")}>
      {zoteroOutcome === "signed-out" && <Notice>{t("zotero.setup.signedOut")}</Notice>}
      <LinkRequestForm action={requestSignInLinkAction} />
    </SignInPanel>
  );
}

export { SignInPage };
