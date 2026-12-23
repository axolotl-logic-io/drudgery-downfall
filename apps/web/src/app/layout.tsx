import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import {
  parseThemeCookie,
  THEME_COOKIE_NAME,
  themeAttributes,
  timerThemeOverride,
} from "@/components/features/appearance/theme-choice.ts";
import { THEME_FONT_VARIABLES } from "@/components/features/appearance/theme-fonts.ts";
import type { Theme } from "@/components/features/appearance/themes.ts";
import { ExperienceFeedback } from "@/components/features/experience/experience-feedback.tsx";
import { HeaderPanel } from "@/components/features/site/header-panel-control.tsx";
import { HydrationMark } from "@/components/features/site/hydration-mark.tsx";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { PageFrame } from "@/components/features/site/page-frame.tsx";
import {
  SITE_METADATA,
  SITE_VIEWPORT,
} from "@/components/features/site/site-metadata.ts";
import { CurrentTimerProvider } from "@/components/features/timer/current-timer-provider.tsx";
import { PAGE_ADDRESS_HEADER } from "@/constants/shared/routes.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import "./globals.css";

// The theme to render in this browser's page.
async function readSavedTheme(): Promise<Theme> {
  return parseThemeCookie((await cookies()).get(THEME_COOKIE_NAME)?.value);
}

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
      className={mergeClasses(THEME_FONT_VARIABLES, "h-full antialiased")}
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
