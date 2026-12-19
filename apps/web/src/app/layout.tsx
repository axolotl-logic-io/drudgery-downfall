import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { JSX, ReactNode } from "react";
import { ExperienceFeedback } from "@/client/features/experience/experience-feedback.tsx";
import { HeaderPanel } from "@/client/features/site/header-panel-control.tsx";
import { HydrationMark } from "@/client/features/site/hydration-mark.tsx";
import { NotificationProvider } from "@/client/features/site/notification.tsx";
import { CurrentTimerProvider } from "@/client/features/timer/current-timer-provider.tsx";
import { currentUser } from "@/server/auth/current-user.ts";
import { readCurrentTimer } from "@/server/reads/timer/current-timer-reads.ts";
import { readSavedTheme } from "@/server/views/appearance/saved-theme-choice.ts";
import { SITE_METADATA, SITE_VIEWPORT } from "@/server/views/site-metadata.ts";
import { PAGE_ADDRESS_HEADER } from "@/shared/domain/routes.ts";
import { PageFrame } from "@/shared/presentation/page-frame.tsx";
import {
  themeAttributes,
  timerThemeOverride,
} from "@/shared/presentation/themes/theme-choice.ts";
import { THEME_FONT_VARIABLES } from "@/shared/presentation/themes/theme-fonts.ts";
import "./globals.css";

export const metadata: Metadata = SITE_METADATA;
export const viewport: Viewport = SITE_VIEWPORT;
export const instant = false;

export default async function RootLayout({
  children,
  header,
}: {
  readonly children: ReactNode;
  readonly header: ReactNode;
}): Promise<JSX.Element> {
  const [theme, requestHeaders, user] = await Promise.all([
    readSavedTheme(),
    headers(),
    currentUser(),
  ]);
  const address = requestHeaders.get(PAGE_ADDRESS_HEADER) ?? "/";
  const [pathname = ""] = address.split("?");
  const search = new URLSearchParams(address.slice(pathname.length));
  let workspace = (
    <HeaderPanel>
      <ExperienceFeedback>{header}</ExperienceFeedback>
      <main className="flex flex-1 flex-col" tabIndex={-1}>
        <PageFrame>{children}</PageFrame>
      </main>
    </HeaderPanel>
  );
  if (user !== undefined) {
    workspace = (
      <CurrentTimerProvider
        key={user.id}
        account={user.id}
        initial={await readCurrentTimer(user.id)}
      >
        {workspace}
      </CurrentTimerProvider>
    );
  }

  return (
    <html
      {...themeAttributes(theme, timerThemeOverride(pathname, search))}
      className={`${THEME_FONT_VARIABLES} h-full antialiased`}
      lang="en"
      suppressHydrationWarning={true}
    >
      <body className="flex min-h-full flex-col">
        <NotificationProvider>{workspace}</NotificationProvider>
        <HydrationMark />
      </body>
    </html>
  );
}
