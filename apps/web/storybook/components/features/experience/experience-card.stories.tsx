import {
  CircleProgress,
  ExperienceCard,
} from "@/components/features/experience/experience-card.tsx";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import preview from "../../../../.storybook/preview.tsx";

const ADDING_PARTIAL = 4;
const CHECKING_OFF_PARTIAL = 6;
const WRITING_PARTIAL = 3;
const CHECKING_OFF_AT_CIRCLE_TEN = 75;
const WRITING_TRANSCENDENT = 60_000;
const COMPACT_WIDTH = "w-80";

const NEW_USER = experienceOf(NO_EVENTS);
const PARTIAL = experienceOf({
  ...NO_EVENTS,
  adding: ADDING_PARTIAL,
  "checking-off": CHECKING_OFF_PARTIAL,
  writing: WRITING_PARTIAL,
});
// Circle 10 starts at 225 experience, so the bar is empty at its start.
const AT_CIRCLE_START = experienceOf({
  ...NO_EVENTS,
  "checking-off": CHECKING_OFF_AT_CIRCLE_TEN,
});
// Past the last title's circle, so no next title is left.
const LAST_TITLE = experienceOf({
  ...NO_EVENTS,
  writing: WRITING_TRANSCENDENT,
});

// The head of Profile: the user's circle and title beside their name, with a
// bar toward the next circle.
const meta = preview.meta({
  component: ExperienceCard,
  tags: ["autodocs"],
  args: {
    experience: PARTIAL,
    children: "Ada",
  },
});

export const Partial = meta.story({});

export const NewUser = meta.story({ args: { experience: NEW_USER } });

export const AtCircleStart = meta.story({
  args: { experience: AT_CIRCLE_START },
});

export const LastTitle = meta.story({ args: { experience: LAST_TITLE } });

// The bar alone, at full width, in its normal and compact sizes.
export const Bar = meta.story({
  render: () => (
    <div className={COMPACT_WIDTH}>
      <CircleProgress experience={PARTIAL} />
    </div>
  ),
});

export const CompactBar = meta.story({
  render: () => (
    <div className={COMPACT_WIDTH}>
      <CircleProgress compact={true} experience={PARTIAL} />
    </div>
  ),
});
