import type { JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { playOpen } from "#storybook/shared/play-open.ts";
import { Button } from "@/web/base/button.tsx";
import { ScheduleDialog } from "@/web/features/schedules/schedule-dialog.tsx";

const TRIGGER: JSX.Element = <Button>Change the schedule</Button>;

const meta = preview.meta({
  component: ScheduleDialog,
  parameters: {
    layout: "centered",
  },
  args: {
    kind: "habit",
    name: "Morning walk",
    schedule: { days: [1, 3, 5, 6, 7], aim: { times: 4, cadence: "weekly" } },
    onSave: fn(() => Promise.resolve(true)),
    trigger: TRIGGER,
  },
  play: playOpen("dialog"),
});

export const Habit = meta.story({});

export const Tally = meta.story({
  args: { kind: "tally", name: "Pages read", schedule: { days: [2, 7] } },
});
