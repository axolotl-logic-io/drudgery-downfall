import type { ComponentProps } from "react";
import preview from "#.storybook/preview.tsx";
import { HOME, NEW_HOME } from "#storybook/shared/home.ts";
import { signedInPage } from "#storybook/shared/site-page.tsx";
import { SKIRMISH_IN_PROGRESS } from "#storybook/shared/skirmishes.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";
import { HomePlaces } from "@/web/features/site/home-places.tsx";

const NEW_ACTIVITY: ComponentProps<typeof HomePage>["activity"] = {
  experience: experienceOf(NO_EVENTS, 0),
  health: MAX_HEALTH,
  potions: { healing: 0, resurrection: 0 },
  skirmish: undefined,
};

const meta = preview.meta({
  component: HomePage,
  decorators: [signedInPage(<HomePlaces />)],
  parameters: { layout: "fullscreen" },
  args: {
    activity: {
      experience: experienceOf({ ...NO_EVENTS, "checking-off": 40 }, 0),
      health: 85,
      potions: { healing: 2, resurrection: 1 },
      skirmish: undefined,
    },
    fight: undefined,
    home: HOME,
  },
});

export const Default = meta.story({});

export const DuringFight = meta.story({ args: { fight: SKIRMISH_IN_PROGRESS } });

export const WithoutGoals = meta.story({
  args: {
    activity: NEW_ACTIVITY,
    home: NEW_HOME,
  },
});

export const WithoutGoalsOrPins = meta.story({
  args: { activity: NEW_ACTIVITY, home: { ...NEW_HOME, pins: [] } },
});
