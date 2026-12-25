import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

async function siteMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: t("site.name"),
    description: t("site.tagline"),
    applicationName: t("site.name"),
  };
}

export { siteMetadata };
