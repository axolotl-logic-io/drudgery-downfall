import type { Metadata } from "next";
import type { JSX } from "react";
import { timeZoneChoices } from "@/shared/domain/accounts/time-zone.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { SignOutButtons } from "@/client/features/accounts/sign-out-buttons.tsx";
import { TimeZoneForm } from "@/client/features/accounts/time-zone-form.tsx";
import { AppearanceChoices } from "@/client/features/appearance/appearance-choices.tsx";
import { SoundChoices } from "@/client/features/sounds/sound-choices.tsx";
import { SettingsSection } from "@/server/views/accounts/settings-section.tsx";
import { ACCOUNT_COPY } from "@/shared/presentation/copy/account.ts";
import { SETTINGS_COPY } from "@/shared/presentation/copy/settings.ts";
import { SOUNDS_COPY } from "@/shared/presentation/copy/sounds.ts";
import { WORKSPACES_COPY } from "@/shared/presentation/copy/workspaces.ts";

const APPEARANCE_ID = "appearance";
const SOUNDS_ID = "sounds";
const TIME_ZONE_ID = "time-zone";
const SECURITY_ID = "security";

export const metadata: Metadata = { title: SETTINGS_COPY.title };

// All preferences stay visible, including bookmarked sections and payment
// feedback. A visitor, or a session that has ended, goes to sign in.
export default async function SettingsPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <SettingsSection id={APPEARANCE_ID} heading={WORKSPACES_COPY.appearance}>
        <AppearanceChoices settings={true} />
      </SettingsSection>
      <SettingsSection id={SOUNDS_ID} heading={SOUNDS_COPY.heading}>
        <SoundChoices settings={true} />
      </SettingsSection>
      <SettingsSection id={TIME_ZONE_ID} heading={ACCOUNT_COPY.timeZoneHeading}>
        <TimeZoneForm saved={user.timeZone} choices={timeZoneChoices()} />
      </SettingsSection>
      <SettingsSection
        id={SECURITY_ID}
        heading={WORKSPACES_COPY.security}
        spacing="gap-4"
      >
        <SignOutButtons />
      </SettingsSection>
    </div>
  );
}
