import preview from "#.storybook/preview.tsx";
import {
  CORRESPONDENCE_VIEW,
  LONG_NAME_VIEW,
  ON_BREAK_VIEW,
  SKIRMISH_VIEW,
  WON_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { stopClock } from "#storybook/shared/timer.ts";
import { SkirmishStream } from "@/web/features/skirmishes/skirmish-stream.tsx";

const meta = preview.meta({
  component: SkirmishStream,
  beforeEach: stopClock,
  parameters: { layout: "fullscreen", docs: { story: { inline: false, height: "720px" } } },
  args: { initial: SKIRMISH_VIEW },
});

export const Working = meta.story({});

export const OnBreak = meta.story({ args: { initial: ON_BREAK_VIEW } });

export const Correspondence = meta.story({ args: { initial: CORRESPONDENCE_VIEW } });

export const LongName = meta.story({ args: { initial: LONG_NAME_VIEW } });

export const Won = meta.story({ args: { initial: WON_VIEW } });
