import { fn } from "storybook/test";
import { ScheduleForm } from "@/components/features/schedules/schedule-form.tsx";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import preview from "../../../../.storybook/preview.tsx";
import { SCHEDULES } from "../../../shared/schedules.ts";

// The form that adds a schedule to a passage, or edits one.
const meta = preview.meta({
  component: ScheduleForm,
  args: {
    schedule: undefined,
    count: 0,
    busy: false,
    problem: undefined,
    onSave: fn(),
    onProblem: fn(),
    onCancel: fn(),
  },
});

export const NewSchedule = meta.story({});

export const EditSchedule = meta.story({
  args: { schedule: SCHEDULES[0], count: SCHEDULES.length },
});

export const Saving = meta.story({ args: { busy: true } });

export const Problem = meta.story({
  args: { problem: SCHEDULES_COPY.problems.times },
});
