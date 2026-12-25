import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { TextLink } from "@/components/base/typography.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("signup.title") }) };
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
