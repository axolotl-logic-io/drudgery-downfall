import preview from "#.storybook/preview.tsx";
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

export const Saved = meta.story({
  args: { saved: "Europe/London" },
});

export const WithError = meta.story({
  args: { error: "Choose a time zone." },
});
