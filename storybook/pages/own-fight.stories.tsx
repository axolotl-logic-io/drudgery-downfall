import preview from "#.storybook/preview.tsx";
import { ACTIVITY, HOME } from "#storybook/shared/home.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import {
  CORRESPONDENCE_VIEW,
  GUEST,
  HOST,
  ON_BREAK_VIEW,
  SKIRMISH_PINS,
  SKIRMISH_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { stopClock } from "#storybook/shared/timer.ts";
import { t } from "#tests/shared/site-text.ts";
import { OwnFight } from "@/web/features/skirmishes/own-fight.tsx";

const meta = preview.meta({
  component: OwnFight,
  decorators: [sitePage({ label: t("fights.heading") })],
  parameters: { layout: "fullscreen" },
  beforeEach: stopClock,
  args: {
    skirmish: { view: SKIRMISH_VIEW, viewer: HOST },
    activity: ACTIVITY,
    home: HOME,
    pins: SKIRMISH_PINS,
    timeZone: "UTC",
  },
});

export const Working = meta.story({});

export const OnBreak = meta.story({ args: { skirmish: { view: ON_BREAK_VIEW, viewer: HOST } } });

export const Correspondence = meta.story({
  args: { skirmish: { view: CORRESPONDENCE_VIEW, viewer: HOST } },
});

export const AsGuest = meta.story({ args: { skirmish: { view: SKIRMISH_VIEW, viewer: GUEST } } });
