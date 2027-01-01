import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import type { TimeZone } from "@/domain/features/accounts/time-zone.ts";
import { Stack } from "@/web/base/stack.tsx";
import { NameForm } from "@/web/features/accounts/name-form.tsx";
import { SettingsSection } from "@/web/features/accounts/settings-section.tsx";
import { SignOutButtons } from "@/web/features/accounts/sign-out-buttons.tsx";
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

function SettingsPage({
  name,
  timeZone,
  timeZones,
  isPrioritizeOn,
  analytics,
}: {
  readonly name: ComponentProps<typeof NameForm>["name"];
  readonly timeZone: TimeZone;
  readonly timeZones: readonly TimeZone[];
  readonly isPrioritizeOn: boolean;
  readonly analytics: { readonly isAnalyticsOn: boolean; readonly isAdmin: boolean };
}): JSX.Element {
  const t = useTranslations();
  return (
    <Stack gap={4}>
      <SettingsSection id={NAME_ID} heading={t("account.nameHeading")}>
        <NameForm name={name} />
      </SettingsSection>
      <SettingsSection id={SOUNDS_ID} heading={t("sounds.heading")}>
        <SoundChoices />
      </SettingsSection>
      <SettingsSection id={TIME_ZONE_ID} heading={t("account.timeZoneHeading")}>
        <TimeZoneForm saved={timeZone} choices={timeZones} />
      </SettingsSection>
      <SettingsSection id={PRIORITIZE_ID} heading={t("priorities.heading")}>
        <PrioritizeSwitch isOn={isPrioritizeOn} />
      </SettingsSection>
      <SettingsSection id={ANALYTICS_ID} heading={t("analytics.heading")}>
        <AnalyticsSettings isOn={analytics.isAnalyticsOn} isAdmin={analytics.isAdmin} />
      </SettingsSection>
      <SettingsSection id={SECURITY_ID} heading={t("settings.security")}>
        <SignOutButtons />
      </SettingsSection>
    </Stack>
  );
}

export { SettingsPage };
