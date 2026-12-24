import type { Metadata } from "next";
import type { JSX } from "react";
import { Stack } from "@/components/base/stack.tsx";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { SettingsSection } from "@/components/features/accounts/settings-section.tsx";
import { SignOutButtons } from "@/components/features/accounts/sign-out-buttons.tsx";
import {
  currentTimeZone,
  timeZoneChoices,
} from "@/components/features/accounts/time-zone.ts";
import { TimeZoneForm } from "@/components/features/accounts/time-zone-form.tsx";
import { AppearanceChoices } from "@/components/features/appearance/appearance-choices.tsx";
import { SoundChoices } from "@/components/features/sounds/sound-choices.tsx";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { SETTINGS_COPY } from "@/copy/features/accounts/settings.ts";
import { SOUNDS_COPY } from "@/copy/features/sounds/sounds.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";

const NAME_ID = "name";
const APPEARANCE_ID = "appearance";
const SOUNDS_ID = "sounds";
const TIME_ZONE_ID = "time-zone";
const SECURITY_ID = "security";

export const metadata: Metadata = { title: SETTINGS_COPY.title };

// Every section stays visible, so a bookmarked section always opens. A
// visitor, or a session that has ended, goes to sign in.
export default async function SettingsPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return (
    <Stack gap={4}>
      <SettingsSection id={NAME_ID} heading={ACCOUNT_COPY.nameHeading}>
        <NameForm name={user.name} />
      </SettingsSection>
      <SettingsSection id={APPEARANCE_ID} heading={SETTINGS_COPY.appearance}>
        <AppearanceChoices settings={true} />
      </SettingsSection>
      <SettingsSection id={SOUNDS_ID} heading={SOUNDS_COPY.heading}>
        <SoundChoices />
      </SettingsSection>
      <SettingsSection id={TIME_ZONE_ID} heading={ACCOUNT_COPY.timeZoneHeading}>
        <TimeZoneForm
          saved={currentTimeZone(user.timeZone)}
          choices={timeZoneChoices()}
        />
      </SettingsSection>
      <SettingsSection id={SECURITY_ID} heading={SETTINGS_COPY.security}>
        <SignOutButtons />
      </SettingsSection>
    </Stack>
  );
}
