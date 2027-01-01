import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readAnalyticsSettings } from "@/server/features/analytics/analytics-settings-reads.ts";
import { SettingsPage } from "@/web/features/accounts/settings-page.tsx";
import { currentTimeZone, timeZoneChoices } from "@/web/features/accounts/time-zone.ts";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("settings.heading"));
}

export default async function Page(): Promise<JSX.Element> {
  const user = await requireUser();
  return (
    <SettingsPage
      name={user.name}
      timeZone={currentTimeZone(user.timeZone)}
      timeZones={timeZoneChoices()}
      isPrioritizeOn={user.isPrioritizeOn}
      analytics={await readAnalyticsSettings(user.id)}
    />
  );
}
