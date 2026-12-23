import { ObsUrlGenerator } from "@/components/features/timer/obs-url-generator.tsx";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import preview from "../../../../.storybook/preview.tsx";

const ACCOUNT_ID = USER_ID.parse("00000000-0000-4000-8000-000000000821");
const SCHEDULE: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: Date.parse("2026-04-12T14:00:00Z"),
};

const meta = preview.meta({
  component: ObsUrlGenerator,
  parameters: {
    layout: "centered",
  },
  args: {
    account: ACCOUNT_ID,
  },
});

export const WithActiveTimer = meta.story({
  args: {
    schedule: SCHEDULE,
  },
});

export const WithoutSchedule = meta.story({
  args: {
    schedule: undefined,
  },
});
