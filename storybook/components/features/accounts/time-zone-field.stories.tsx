import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { TimeZoneField } from "@/components/features/accounts/time-zone-field.tsx";

const meta = preview.meta({
  component: TimeZoneField,
  args: {
    choices: [
      "UTC",
      "America/New_York",
      "America/Los_Angeles",
      "Europe/London",
      "Asia/Tokyo",
    ],
  },
});

export const BrowserZone = meta.story({});

export const WithError = meta.story({
  args: { error: t("account.timeZoneUnknown") },
});
