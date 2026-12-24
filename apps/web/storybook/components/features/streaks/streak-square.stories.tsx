import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { StreakSquare } from "@/components/features/streaks/streak-square.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { THESIS_ID } from "../../../shared/passages.ts";

const TASK = "Draft 300 words";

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
  args: {
    grimoireId: THESIS_ID,
    number: 1,
    text: TASK,
    cadence: "daily",
    date: "2026-04-12",
    mark: "done",
    current: false,
    onMark: fn(),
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
