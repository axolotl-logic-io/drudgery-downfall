import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { Notice } from "@/components/base/form-message.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("login.title") }) };
}

export default async function SignInPage({
  searchParams,
}: PageProps<"/login">): Promise<JSX.Element> {
  const t = await getTranslations();
  const { zotero } = await searchParams;
  return (
    <SignInPanel intro={t("login.intro")}>
      {zotero === "signed-out" && (
        <Notice>{t("zotero.setup.signedOut")}</Notice>
      )}
      <LinkRequestForm action={requestSignInLinkAction} />
    </SignInPanel>
  );
}
