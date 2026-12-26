import type { Metadata, Viewport } from "next";
import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { UsageTracking } from "@/components/features/analytics/usage-tracking.tsx";
import { THEME_FONT_VARIABLES } from "@/components/features/appearance/theme-fonts.ts";
import { ExperienceFeedback } from "@/components/features/experience/experience-feedback.tsx";
import { HeaderPanelProvider } from "@/components/features/site/header-panel-control.tsx";
import { HydrationMark } from "@/components/features/site/hydration-mark.tsx";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { PageFrame } from "@/components/features/site/page-frame.tsx";
import { siteMetadata } from "@/components/features/site/site-metadata.ts";
import { CurrentTimerProvider } from "@/components/features/timer/current-timer-provider.tsx";
import { SiteTextProvider } from "@/i18n/site-text-provider.tsx";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  return await siteMetadata();
}
export const viewport: Viewport = { themeColor: "rgb(33, 23, 26)" };
export const instant = false;

export default async function RootLayout({
  children,
  header,
}: {
  readonly children: ReactNode;
  readonly header: ReactNode;
}): Promise<JSX.Element> {
  const user = await currentUser();
  let workspace = (
    <HeaderPanelProvider>
      <ExperienceFeedback>{header}</ExperienceFeedback>
      <main className="flex flex-1 flex-col" tabIndex={-1}>
        <PageFrame>{children}</PageFrame>
      </main>
    </HeaderPanelProvider>
  );
  if (user !== undefined) {
    workspace = (
      <CurrentTimerProvider
        key={user.id}
        account={user.id}
        initial={await readCurrentTimer(user.id)}
      >
        {workspace}
        <UsageTracking />
      </CurrentTimerProvider>
    );
  }

  return (
    <html
      className={mergeClasses(THEME_FONT_VARIABLES, "h-full antialiased")}
      lang="en"
    >
      <body className="flex min-h-full flex-col">
        <SiteTextProvider>
          <NotificationProvider>{workspace}</NotificationProvider>
        </SiteTextProvider>
        <HydrationMark />
      </body>
    </html>
  );
}
