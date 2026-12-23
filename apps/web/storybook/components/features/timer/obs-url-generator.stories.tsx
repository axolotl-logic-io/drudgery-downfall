import { ObsUrlGenerator } from "@/components/features/timer/obs-url-generator.tsx";
import { USER_ID } from "@/domain/shared/ids.ts";
import preview from "../../../../.storybook/preview.tsx";
import { TRAIL_SCHEDULE } from "../../../fixtures/timer.ts";

const ACCOUNT_ID = USER_ID.parse("00000000-0000-4000-8000-000000000821");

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
    schedule: TRAIL_SCHEDULE,
  },
});

export const WithoutSchedule = meta.story({
  args: {
    schedule: undefined,
  },
});
