import { EventTiles } from "@/components/features/experience/event-tiles.tsx";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import preview from "../../../../.storybook/preview.tsx";

const SLAYING_EXPERIENCE_PARTIAL = 7;
const SLAYING_EXPERIENCE_FULL = 20;
const SLAYINGS_FULL = 3;

// The user's events as tiles, most experience first. An untried event says
// what its first point is worth.
const meta = preview.meta({
  component: EventTiles,
  tags: ["autodocs"],
});

export const Untried = meta.story({
  args: { experience: experienceOf(NO_EVENTS) },
});

export const Partial = meta.story({
  args: {
    experience: experienceOf(
      {
        ...NO_EVENTS,
        adding: 4,
        "checking-off": 2,
        slaying: 1,
      },
      SLAYING_EXPERIENCE_PARTIAL,
    ),
  },
});

export const AllTried = meta.story({
  args: {
    experience: experienceOf(
      {
        adding: 10,
        "checking-off": 5,
        writing: 8,
        slaying: SLAYINGS_FULL,
      },
      SLAYING_EXPERIENCE_FULL,
    ),
  },
});
