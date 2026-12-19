import { TimeZoneField } from "@/client/shared/time-zone-field.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Time Zone Field",
  component: TimeZoneField,
  tags: ["autodocs"],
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
