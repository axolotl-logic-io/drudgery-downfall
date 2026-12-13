import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { JSX, ReactNode } from "react";
import { currentUser } from "@/auth/current-user.ts";
import { ExperienceFeedback } from "@/components/experience/experience-feedback.tsx";
import { HeaderPanel } from "@/components/header-panel-control.tsx";
import { HydrationMark } from "@/components/hydration-mark.tsx";
import { CurrentTimerProvider } from "@/components/timer/current-timer-provider.tsx";
import { NotificationProvider } from "@/components/ui/notification.tsx";
import { PAGE_ADDRESS_HEADER } from "@/routes.ts";
import { SITE_METADATA, SITE_VIEWPORT } from "@/server/views/site-metadata.ts";
import { PageFrame } from "@/shared/presentation/page-frame.tsx";
import { readSavedThemeChoice } from "@/themes/saved-theme-choice.ts";
import { themeAttributes, timerThemeOverride } from "@/themes/theme-choice.ts";
import { THEME_FONT_VARIABLES } from "@/themes/theme-fonts.ts";
import { readCurrentTimer } from "@/timer/current-timer-reads.ts";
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
  const [appearance, requestHeaders, user] = await Promise.all([
    readSavedThemeChoice(),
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
      {...themeAttributes(appearance, timerThemeOverride(pathname, search))}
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
