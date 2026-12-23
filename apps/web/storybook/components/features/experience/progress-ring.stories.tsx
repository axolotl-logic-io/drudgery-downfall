import type { ComponentType, JSX } from "react";
import { ProgressRing } from "@/components/features/experience/progress-ring.tsx";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import preview from "../../../../.storybook/preview.tsx";

const ADDING_HALF = 10;
const ADDING_NEARLY_FULL = 14;
const ADDING_AT_NEXT_CIRCLE = 15;
const RING_BOX = "relative size-40";

// Gives the ring a box to fill, as its parents do.
function ringBox(Story: ComponentType): JSX.Element {
  return (
    <div className={RING_BOX}>
      <Story />
    </div>
  );
}

// The ring that fills toward the next circle. Circle 2 runs from 5 to 15
// experience, so its states are easy to read.
const meta = preview.meta({
  component: ProgressRing,
  tags: ["autodocs"],
  decorators: [ringBox],
  args: { experience: experienceOf(NO_EVENTS) },
});

export const Empty = meta.story({});

export const Half = meta.story({
  args: { experience: experienceOf({ ...NO_EVENTS, adding: ADDING_HALF }) },
});

export const NearlyFull = meta.story({
  args: {
    experience: experienceOf({ ...NO_EVENTS, adding: ADDING_NEARLY_FULL }),
  },
});

export const JustReachedCircle = meta.story({
  args: {
    experience: experienceOf({ ...NO_EVENTS, adding: ADDING_AT_NEXT_CIRCLE }),
  },
});
