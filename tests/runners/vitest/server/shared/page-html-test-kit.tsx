import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteTextProvider } from "@/i18n/site-text-provider.tsx";

function siteHtml(page: ReactNode): string {
  return renderToStaticMarkup(<SiteTextProvider>{page}</SiteTextProvider>);
}

export { siteHtml };
