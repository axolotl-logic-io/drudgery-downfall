import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { SettingsSection } from "@/components/features/accounts/settings-section.tsx";

const meta = preview.meta({
  component: SettingsSection,
  args: {
    id: "name",
    heading: t("account.nameHeading"),
    children: <NameForm name="Maren Ashford" />,
  },
});

export const Default = meta.story({});
