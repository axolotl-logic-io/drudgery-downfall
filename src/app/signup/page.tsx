import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { SIGN_IN_PATH } from "@/shared/constants/routes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { LinkRequestForm } from "@/web/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/web/features/accounts/sign-in-panel.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("signup.title"));
}

export default function SignUpPage(): JSX.Element {
  const t = useTranslations();
  return (
    <SignInPanel intro={t("signup.intro")}>
      <LinkRequestForm action={requestSignInLinkAction} />
      <p className="text-center text-balance text-muted">
        {t("signup.signInPrompt")}{" "}
        <TextLink className="whitespace-nowrap" href={SIGN_IN_PATH}>
          {t("signup.signInLink")}
        </TextLink>
      </p>
    </SignInPanel>
  );
}
