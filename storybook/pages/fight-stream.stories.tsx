import preview from "#.storybook/preview.tsx";
import { barePage } from "#storybook/shared/site-page.tsx";
import {
  ABANDONED_VIEW,
  CORRESPONDENCE_VIEW,
  FLED_VIEW,
  LOST_VIEW,
  ON_BREAK_VIEW,
  SKIRMISH_VIEW,
  WON_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { stopClock } from "#storybook/shared/timer.ts";
import { SkirmishStream } from "@/web/features/skirmishes/skirmish-stream.tsx";

const meta = preview.meta({
  component: SkirmishStream,
  decorators: [barePage],
  beforeEach: stopClock,
  parameters: { layout: "fullscreen" },
  args: { host: "drudgery.example", initial: SKIRMISH_VIEW },
});

export const Working = meta.story({});

export const OnBreak = meta.story({ args: { initial: ON_BREAK_VIEW } });

export const Correspondence = meta.story({ args: { initial: CORRESPONDENCE_VIEW } });

export const Won = meta.story({ args: { initial: WON_VIEW } });

export const Defeated = meta.story({ args: { initial: LOST_VIEW } });

export const Idle = meta.story({ args: { initial: ABANDONED_VIEW } });

export const Fled = meta.story({ args: { initial: FLED_VIEW } });
