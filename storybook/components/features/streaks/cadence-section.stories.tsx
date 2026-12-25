import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { TODAY } from "#storybook/shared/passages.ts";
import { STREAK_GRIMOIRES } from "#storybook/shared/streaks.ts";
import { CadenceSection } from "@/components/features/streaks/cadence-section.tsx";

// One cadence's tasks in the Recurring tasks widget.
const meta = preview.meta({
  component: CadenceSection,
  parameters: {
    layout: "padded",
  },
  args: {
    cadence: "daily",
    grimoires: STREAK_GRIMOIRES,
    today: TODAY,
    onMark: fn(),
  },
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <div className="@container">
        <Story />
      </div>
    ),
  ],
});

export const Daily = meta.story({});

export const Monthly = meta.story({ args: { cadence: "monthly" } });
