import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { CreditsPage } from "@/web/features/site/credits-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("credits.heading"));
}

export default function Page(): JSX.Element {
  return <CreditsPage />;
}
