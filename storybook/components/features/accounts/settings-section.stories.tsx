import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { NameForm } from "@/client/features/accounts/name-form.tsx";
import { SettingsSection } from "@/client/features/accounts/settings-section.tsx";

const meta = preview.meta({
  component: SettingsSection,
  args: {
    id: "name",
    heading: t("account.nameHeading"),
    children: <NameForm name="Maren Ashford" />,
  },
});

export const Default = meta.story({});
