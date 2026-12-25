"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { THEME_FONT_VARIABLES } from "@/components/features/appearance/theme-fonts.ts";
import { PageError } from "@/components/features/site/page-error.tsx";
import { PageFrame } from "@/components/features/site/page-frame.tsx";
import { SiteTextProvider } from "@/i18n/site-text-provider.tsx";
import "./globals.css";

function SiteTitle(): JSX.Element {
  const t = useTranslations();
  return <title>{t("site.name")}</title>;
}

export default function GlobalError({
  error,
  retry,
}: {
  readonly error: Error & { digest?: string };
  readonly retry: () => void;
}): JSX.Element {
  return (
    <html
      className={mergeClasses(THEME_FONT_VARIABLES, "h-full antialiased")}
      lang="en"
    >
      <body className="flex min-h-full flex-col">
        <SiteTextProvider>
          <SiteTitle />
          <main className="flex flex-1 flex-col">
            <PageFrame>
              <PageError error={error} onRetry={retry} />
            </PageFrame>
          </main>
        </SiteTextProvider>
      </body>
    </html>
  );
}
