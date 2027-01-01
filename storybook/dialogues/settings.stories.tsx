import preview from "#.storybook/preview.tsx";
import { click, opensConfirmation } from "#storybook/shared/open-dialog.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { SettingsPage } from "@/web/features/accounts/settings-page.tsx";
import { timeZoneChoices } from "@/web/features/accounts/time-zone.ts";

const meta = preview.meta({
  component: SettingsPage,
  decorators: [sitePage({ label: t("settings.heading") })],
  parameters: { layout: "fullscreen" },
  args: {
    name: "Marlow",
    timeZone: "America/New_York",
    timeZones: timeZoneChoices(),
    analytics: { isAnalyticsOn: true, isAdmin: false },
  },
});

export const SignOutEverywhere = meta.story({
  play: opensConfirmation(
    t("account.signOutEverywhereTitle"),
    click("button", t("account.signOutEverywhere")),
  ),
});
