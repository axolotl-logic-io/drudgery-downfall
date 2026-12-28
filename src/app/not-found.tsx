import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { PageNotFound } from "@/web/features/site/page-not-found.tsx";

export default function NotFound(): JSX.Element {
  const t = useTranslations();
  return <PageNotFound message={t("problems.pageNotFound")} />;
}
