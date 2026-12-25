"use client";

import type { JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { THEME_FONT_VARIABLES } from "@/components/features/appearance/theme-fonts.ts";
import { PageError } from "@/components/features/site/page-error.tsx";
import { PageFrame } from "@/components/features/site/page-frame.tsx";
import { SITE_COPY } from "@/copy/shared/site.ts";
import "./globals.css";

// Replaces the whole document when the root layout fails, as when it can't read
// the session, so it brings its own styles and fonts.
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
        <title>{SITE_COPY.name}</title>
        <main className="flex flex-1 flex-col">
          <PageFrame>
            <PageError error={error} onRetry={retry} />
          </PageFrame>
        </main>
      </body>
    </html>
  );
}
