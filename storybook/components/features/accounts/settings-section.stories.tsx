import preview from "#.storybook/preview.tsx";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { SettingsSection } from "@/components/features/accounts/settings-section.tsx";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";

const meta = preview.meta({
  component: SettingsSection,
  args: {
    id: "name",
    heading: ACCOUNT_COPY.nameHeading,
    children: <NameForm name="Maren Ashford" />,
  },
});

export const Default = meta.story({});
