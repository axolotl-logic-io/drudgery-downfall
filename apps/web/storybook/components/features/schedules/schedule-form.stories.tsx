import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { ScheduleForm } from "@/components/features/schedules/schedule-form.tsx";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import preview from "../../../../.storybook/preview.tsx";
import { SCHEDULES } from "../../../fixtures/schedules.ts";

const refuse = fn();
const save = fn();

async function submit({
  canvas,
  userEvent,
}: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> {
  await userEvent.click(
    canvas.getByRole("button", { name: SCHEDULES_COPY.add }),
  );
}

// The form that adds a schedule to a passage, or edits one.
const meta = preview.meta({
  component: ScheduleForm,
  args: {
    schedule: undefined,
    count: 0,
    busy: false,
    problem: undefined,
    onSave: save,
    onProblem: refuse,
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

export const WithoutDays = meta.story({
  play: async (
    context: Pick<StoryContext, "canvas" | "userEvent">,
  ): Promise<void> => {
    await submit(context);
    await expect(refuse).toHaveBeenCalledWith(SCHEDULES_COPY.problems.days);
  },
});

export const Submitted = meta.story({
  play: async (
    context: Pick<StoryContext, "canvas" | "userEvent">,
  ): Promise<void> => {
    await context.userEvent.click(
      context.canvas.getByRole("checkbox", { name: "Monday" }),
    );
    await submit(context);
    await expect(save).toHaveBeenCalledWith({
      days: [1],
      startMinute: 540,
      endMinute: 600,
      color: 0,
    });
  },
});
