import preview from "#.storybook/preview.tsx";
import { topSitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { SettingsPage } from "@/web/features/accounts/settings-page.tsx";
import { timeZoneChoices } from "@/web/features/accounts/time-zone.ts";

const meta = preview.meta({
  component: SettingsPage,
  decorators: [topSitePage({ label: t("settings.heading") })],
  parameters: { layout: "fullscreen" },
  args: {
    name: "Marlow",
    timeZone: "America/New_York",
    timeZones: timeZoneChoices(),
    isPrioritizeOn: false,
    analytics: { isAnalyticsOn: true, isAdmin: false },
  },
});

export const Default = meta.story({});

export const Admin = meta.story({ args: { analytics: { isAnalyticsOn: true, isAdmin: true } } });
