import preview from "#.storybook/preview.tsx";
import { HOME } from "#storybook/shared/home.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import {
  CORRESPONDENCE_VIEW,
  GUEST,
  HOST,
  ON_BREAK_VIEW,
  SKIRMISH_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { stopClock } from "#storybook/shared/timer.ts";
import { t } from "#tests/shared/site-text.ts";
import { SKIRMISH_WIDGET } from "@/domain/features/skirmishes/skirmish-pins.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import { OwnFight } from "@/web/features/skirmishes/own-fight.tsx";

const meta = preview.meta({
  component: OwnFight,
  decorators: [sitePage({ label: t("fights.heading") })],
  parameters: { layout: "fullscreen" },
  beforeEach: stopClock,
  args: {
    skirmish: { view: SKIRMISH_VIEW, viewer: HOST },
    activity: {
      experience: experienceOf({ ...NO_EVENTS, "checking-off": 40 }, 0),
      health: 85,
      potions: { healing: 2, resurrection: 1 },
    },
    home: HOME,
    pins: SKIRMISH_WIDGET.options.map((id, row) => ({ id, row })),
    timeZone: "UTC",
  },
});

export const Working = meta.story({});

export const OnBreak = meta.story({ args: { skirmish: { view: ON_BREAK_VIEW, viewer: HOST } } });

export const Correspondence = meta.story({
  args: { skirmish: { view: CORRESPONDENCE_VIEW, viewer: HOST } },
});

export const AsGuest = meta.story({ args: { skirmish: { view: SKIRMISH_VIEW, viewer: GUEST } } });
