import type { Metadata, Viewport } from "next";
import { unstable_rethrow } from "next/navigation";
import type { JSX, ReactNode } from "react";
import type { FightTimer } from "@/domain/features/timer/current-timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { SiteTextProvider } from "@/i18n/site-text-provider.tsx";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import { readFightTimer } from "@/server/features/timer/fight-timer-reads.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { UsageTracking } from "@/web/features/analytics/usage-tracking.tsx";
import { THEME_FONT_VARIABLES } from "@/web/features/appearance/theme-fonts.ts";
import { HydrationMark } from "@/web/features/site/hydration-mark.tsx";
import { NotificationProvider } from "@/web/features/site/notification.tsx";
import { PageShell } from "@/web/features/site/page-shell.tsx";
import { siteMetadata } from "@/web/features/site/site-metadata.ts";
import { CurrentTimerProvider } from "@/web/features/timer/current-timer-provider.tsx";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  return await siteMetadata();
}
export const viewport: Viewport = { themeColor: "rgb(33, 23, 26)" };
export const instant = false;

async function fightTimer(user: UserId): Promise<FightTimer | undefined> {
  try {
    return await readFightTimer(user);
  } catch (error) {
    unstable_rethrow(error);
    // The read logs its own failure. The timer works without the fight, and the
    // site refuses to change it during one.
    return undefined;
  }
}

export default async function RootLayout({
  children,
  header,
}: {
  readonly children: ReactNode;
  readonly header: ReactNode;
}): Promise<JSX.Element> {
  const user = await currentUser();
  let workspace = <PageShell header={header}>{children}</PageShell>;
  if (user !== undefined) {
    const [timer, fight] = await Promise.all([readCurrentTimer(user.id), fightTimer(user.id)]);
    workspace = (
      <CurrentTimerProvider key={user.id} account={user.id} initial={timer} fight={fight}>
        {workspace}
        <UsageTracking />
      </CurrentTimerProvider>
    );
  }

  return (
    <html className={mergeClasses(THEME_FONT_VARIABLES, "h-full antialiased")} lang="en">
      <body className="flex min-h-full flex-col">
        <SiteTextProvider>
          <NotificationProvider>{workspace}</NotificationProvider>
        </SiteTextProvider>
        <HydrationMark />
      </body>
    </html>
  );
}
