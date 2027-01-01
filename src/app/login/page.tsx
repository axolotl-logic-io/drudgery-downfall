import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { SignInPage } from "@/web/features/accounts/sign-in-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("login.title"));
}

export default function Page(): JSX.Element {
  return <SignInPage />;
}
