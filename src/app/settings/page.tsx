import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readAnalyticsSettings } from "@/server/features/analytics/analytics-settings-reads.ts";
import { Stack } from "@/web/base/stack.tsx";
import { NameForm } from "@/web/features/accounts/name-form.tsx";
import { SettingsSection } from "@/web/features/accounts/settings-section.tsx";
import { SignOutButtons } from "@/web/features/accounts/sign-out-buttons.tsx";
import {
  currentTimeZone,
  timeZoneChoices,
} from "@/web/features/accounts/time-zone.ts";
import { TimeZoneForm } from "@/web/features/accounts/time-zone-form.tsx";
import { AnalyticsSettings } from "@/web/features/analytics/settings-analytics.tsx";
import { PrioritizeSwitch } from "@/web/features/priorities/prioritize-switch.tsx";
import { SoundChoices } from "@/web/features/sounds/sound-choices.tsx";

const NAME_ID = "name";
const SOUNDS_ID = "sounds";
const TIME_ZONE_ID = "time-zone";
const PRIORITIZE_ID = "prioritize";
const ANALYTICS_ID = "analytics";
const SECURITY_ID = "security";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("settings.heading") }) };
}

export default async function SettingsPage(): Promise<JSX.Element> {
  const t = await getTranslations();
  const user = await requireUser();
  const analytics = await readAnalyticsSettings(user.id);
  return (
    <Stack gap={4}>
      <SettingsSection id={NAME_ID} heading={t("account.nameHeading")}>
        <NameForm name={user.name} />
      </SettingsSection>
      <SettingsSection id={SOUNDS_ID} heading={t("sounds.heading")}>
        <SoundChoices />
      </SettingsSection>
      <SettingsSection id={TIME_ZONE_ID} heading={t("account.timeZoneHeading")}>
        <TimeZoneForm
          saved={currentTimeZone(user.timeZone)}
          choices={timeZoneChoices()}
        />
      </SettingsSection>
      <SettingsSection id={PRIORITIZE_ID} heading={t("priorities.heading")}>
        <PrioritizeSwitch isOn={user.isPrioritizeOn} />
      </SettingsSection>
      <SettingsSection id={ANALYTICS_ID} heading={t("analytics.heading")}>
        <AnalyticsSettings
          isOn={analytics.isAnalyticsOn}
          isAdmin={analytics.isAdmin}
        />
      </SettingsSection>
      <SettingsSection id={SECURITY_ID} heading={t("settings.security")}>
        <SignOutButtons />
      </SettingsSection>
    </Stack>
  );
}
