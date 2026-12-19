import type { JSX } from "react";
import { SettingsSection } from "@/server/views/accounts/settings-section.tsx";
import preview from "../../../../.storybook/preview.tsx";

const SECTION_ID = "display-name";
const SECTION_HEADING = "Display name";
const SETTING_TEXT =
  "Your display name appears on your grimoires and in shared essays.";

function settingBody(): JSX.Element {
  return (
    <>
      <p className="text-muted text-sm">{SETTING_TEXT}</p>
      <p className="font-semibold">Ann Shteir</p>
    </>
  );
}

// One section of the account settings page: a panel with a heading and the
// settings it holds.
const meta = preview.meta({
  title: "Views/Accounts/Settings Section",
  component: SettingsSection,
  tags: ["autodocs"],
  args: {
    id: SECTION_ID,
    heading: SECTION_HEADING,
    children: settingBody(),
  },
});

export const Default = meta.story({});

export const SpacedApart = meta.story({
  args: { spacing: "gap-4" },
});

export const Empty = meta.story({
  args: {
    id: "danger-zone",
    heading: "Delete account",
    children: (
      <p className="text-muted text-sm">
        No settings are open to change in this section yet.
      </p>
    ),
  },
});
