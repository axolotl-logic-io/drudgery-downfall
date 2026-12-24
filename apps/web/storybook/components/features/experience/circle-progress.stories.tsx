import type { ComponentType, JSX } from "react";
import { CircleProgress } from "@/components/features/experience/circle-progress.tsx";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import preview from "../../../../.storybook/preview.tsx";

const ADDING_PARTIAL = 4;
const CHECKING_OFF_PARTIAL = 6;
const WRITING_PARTIAL = 3;
const CHECKING_OFF_AT_CIRCLE_TEN = 75;

// Gives the bar a width to fill, as its parents do.
function barFrame(Story: ComponentType): JSX.Element {
  return (
    <div className="w-80">
      <Story />
    </div>
  );
}

// The bar toward the next circle, beside the user's health on Home.
const meta = preview.meta({
  component: CircleProgress,
  decorators: [barFrame],
  args: {
    experience: experienceOf({
      ...NO_EVENTS,
      adding: ADDING_PARTIAL,
      "checking-off": CHECKING_OFF_PARTIAL,
      writing: WRITING_PARTIAL,
    }),
  },
});

export const Partial = meta.story({});

export const NewUser = meta.story({
  args: { experience: experienceOf(NO_EVENTS) },
});

// Circle 10 starts at 225 experience, so the bar is empty at its start.
export const AtCircleStart = meta.story({
  args: {
    experience: experienceOf({
      ...NO_EVENTS,
      "checking-off": CHECKING_OFF_AT_CIRCLE_TEN,
    }),
  },
});
