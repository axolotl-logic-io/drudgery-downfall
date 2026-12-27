import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { TODAY } from "#storybook/shared/passages.ts";
import { STREAK_GRIMOIRES } from "#storybook/shared/streaks.ts";
import { CadenceSection } from "@/client/features/streaks/cadence-section.tsx";

const meta = preview.meta({
  component: CadenceSection,
  parameters: {
    layout: "padded",
  },
  args: {
    cadence: "daily",
    grimoires: STREAK_GRIMOIRES,
    order: [],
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
