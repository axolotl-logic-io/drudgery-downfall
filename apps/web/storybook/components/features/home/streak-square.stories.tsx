import type { StoryContext } from "@storybook/nextjs-vite";
import type { ComponentType, JSX } from "react";
import { expect, fn } from "storybook/test";
import { StreakSquare } from "@/components/features/home/streak-square.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { THESIS_ID } from "../../../fixtures/passages.ts";

const TASK = "Draft 300 words";
const DATE = "2026-04-12";
const onMark = fn();

function tableFrame(Story: ComponentType): JSX.Element {
  return (
    <table>
      <tbody>
        <tr>
          <th className="font-normal" scope="row">
            {TASK}
          </th>
          <Story />
        </tr>
      </tbody>
    </table>
  );
}

// One recurring task's square in one period of a streak table.
const meta = preview.meta({
  component: StreakSquare,
  tags: ["autodocs"],
  args: {
    questId: THESIS_ID,
    number: 1,
    text: TASK,
    cadence: "daily",
    date: DATE,
    mark: "done",
    current: false,
    onMark,
  },
  decorators: [tableFrame],
});

export const Done = meta.story({});

export const Missed = meta.story({ args: { mark: "missed" } });

export const PendingToday = meta.story({
  args: { mark: "pending", current: true },
});

export const BeforeTaskAdded = meta.story({ args: { mark: "unadded" } });

export const LaterPeriod = meta.story({ args: { mark: "untracked" } });

export const Checked = meta.story({
  args: { mark: "missed" },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(canvas.getByRole("button"));
    await expect(onMark).toHaveBeenCalledWith({
      questId: THESIS_ID,
      number: 1,
      date: DATE,
      done: true,
    });
  },
});
