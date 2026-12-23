import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { HomeSchedules } from "@/components/features/home/home-schedules.tsx";
import { hoursLabel } from "@/components/features/schedules/clock-time.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import preview from "../../../../.storybook/preview.tsx";

const THESIS_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000621");
const LIFE_ID = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000622");

const THESIS_HOURS = [
  { id: "schedule-writing", startMinute: 480, endMinute: 720 },
  { id: "schedule-revising", startMinute: 1080, endMinute: 1200 },
] as const;
const FIRST_THESIS_TASK = "Draft transition between sections two and three";

const meta = preview.meta({
  component: HomeSchedules,
  parameters: {
    layout: "padded",
  },
  args: {
    date: "2026-04-12",
  },
});

// A passage scheduled twice today gets one card with both stretches of
// time, and lists its tasks once.
export const ScheduledToday = meta.story({
  args: {
    passages: [
      {
        name: "Thesis tasks",
        type: "task",
        grimoire: "Thesis",
        grimoireId: THESIS_ID,
        passageId: "00000000-0000-4000-8000-000000000631",
        color: 0,
        hours: THESIS_HOURS,
        tasks: [
          {
            id: "00000000-0000-4000-8000-000000000641",
            text: FIRST_THESIS_TASK,
            checkedOff: false,
          },
          {
            id: "00000000-0000-4000-8000-000000000642",
            text: "Write 300 words before noon",
            checkedOff: true,
          },
        ],
      },
      {
        name: "Errands",
        type: "task",
        grimoire: "Life",
        grimoireId: LIFE_ID,
        passageId: "00000000-0000-4000-8000-000000000632",
        color: 1,
        hours: [{ id: "schedule-errands", startMinute: 720, endMinute: 1020 }],
        tasks: [
          {
            id: "00000000-0000-4000-8000-000000000643",
            text: "Return interlibrary loan books",
            checkedOff: false,
          },
        ],
      },
    ],
  },
  // getByRole and getByText fail when more than one element matches, so
  // the passage has one card, and its first task shows once.
  play: async ({ canvas }: Pick<StoryContext, "canvas">): Promise<void> => {
    const link = canvas.getByRole("link", { name: "Thesis tasks" });
    const thesis = within(
      link.closest<HTMLElement>("li[data-schedule-palette]") ?? link,
    );
    await Promise.all([
      ...THESIS_HOURS.map(({ startMinute, endMinute }) =>
        expect(
          thesis.getByText(hoursLabel(startMinute, endMinute)),
        ).toBeVisible(),
      ),
      expect(canvas.getByText(FIRST_THESIS_TASK)).toBeVisible(),
    ]);
  },
});

export const PassagesWithoutTasks = meta.story({
  args: {
    passages: [
      {
        name: "Chapter draft",
        type: "essay",
        grimoire: "Thesis",
        grimoireId: THESIS_ID,
        passageId: "00000000-0000-4000-8000-000000000633",
        color: 2,
        hours: [{ id: "schedule-reading", startMinute: 1200, endMinute: 1439 }],
        tasks: [],
      },
    ],
  },
});

export const NothingScheduled = meta.story({
  args: {
    passages: [],
  },
});
