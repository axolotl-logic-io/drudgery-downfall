import type { Metadata } from "next";
import type { JSX } from "react";
import { ZOTERO_OUTCOME } from "@/domain/features/zotero/zotero-setup.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { SignInPage } from "@/web/features/accounts/sign-in-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("login.title"));
}

export default async function Page({ searchParams }: PageProps<"/login">): Promise<JSX.Element> {
  const { zotero } = await searchParams;
  return <SignInPage zoteroOutcome={ZOTERO_OUTCOME.safeParse(zotero).data} />;
}
