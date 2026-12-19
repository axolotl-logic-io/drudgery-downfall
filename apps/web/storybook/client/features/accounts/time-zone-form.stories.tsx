import { TimeZoneForm } from "@/client/features/accounts/time-zone-form.tsx";
import preview from "../../../../.storybook/preview.tsx";

const TIME_ZONES: readonly string[] = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Asia/Tokyo",
  "UTC",
];

const meta = preview.meta({
  title: "Features/Accounts/Time Zone Form",
  component: TimeZoneForm,
  tags: ["autodocs"],
  args: {
    saved: "America/New_York",
    choices: TIME_ZONES,
  },
});

export const Default = meta.story({});

export const UtcDefault = meta.story({
  args: {
    saved: "UTC",
  },
});
