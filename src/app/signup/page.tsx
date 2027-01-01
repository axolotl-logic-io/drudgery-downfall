import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { SignUpPage } from "@/web/features/accounts/sign-up-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("signup.title"));
}

export default function Page(): JSX.Element {
  return <SignUpPage />;
}
