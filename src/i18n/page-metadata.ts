import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { Translate } from "@/i18n/translate.ts";

/** Titles a page's tab with the page's name and the site's. */
async function pageMetadata(nameOf: (t: Translate) => string | Promise<string>): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: await nameOf(t) }) };
}

export { pageMetadata };
