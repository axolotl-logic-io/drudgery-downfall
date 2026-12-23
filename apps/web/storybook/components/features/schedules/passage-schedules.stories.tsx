import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, fn, mocked } from "storybook/test";
import { readPassageSchedulesAction } from "@/actions/features/schedules/schedule-actions.ts";
import { PassageSchedules } from "@/components/features/schedules/passage-schedules.tsx";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import preview from "../../../../.storybook/preview.tsx";
import { TASKS, THESIS_ID } from "../../../fixtures/passages.ts";
import { SCHEDULES } from "../../../fixtures/schedules.ts";

function readSchedules(): void {
  mocked(readPassageSchedulesAction).mockResolvedValue({
    kind: "saved",
    schedules: SCHEDULES,
  });
}

// A passage's schedules in its settings, which it reads as they open.
const meta = preview.meta({
  component: PassageSchedules,
  args: { grimoireId: THESIS_ID, passageId: TASKS.id, onBusy: fn() },
});

export const Listed = meta.story({ beforeEach: readSchedules });

export const None = meta.story({
  beforeEach: (): void => {
    mocked(readPassageSchedulesAction).mockResolvedValue({
      kind: "saved",
      schedules: [],
    });
  },
});

export const Loading = meta.story({
  beforeEach: (): void => {
    mocked(readPassageSchedulesAction).mockReturnValue(Promise.race([]));
  },
});

export const LoadFailed = meta.story({
  beforeEach: (): void => {
    mocked(readPassageSchedulesAction).mockRejectedValue(
      new Error("No answer"),
    );
  },
  play: async ({ canvas }: Pick<StoryContext, "canvas">): Promise<void> => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      SCHEDULES_COPY.loadProblem,
    );
  },
});

export const Adding = meta.story({
  beforeEach: readSchedules,
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      await canvas.findByRole("button", { name: SCHEDULES_COPY.add }),
    );
    await expect(
      canvas.getByRole("form", { name: SCHEDULES_COPY.addForm }),
    ).toBeVisible();
  },
});
