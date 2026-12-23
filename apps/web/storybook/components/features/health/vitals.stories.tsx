import { Vitals } from "@/components/features/health/vitals.tsx";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import preview from "../../../../.storybook/preview.tsx";

const CHECKING_OFF_STEPS = 40;
const LOW_HEALTH = 15;
const HALF_HEALTH: number = MAX_HEALTH / 2;
const NO_HEALTH = 0;

const EXPERIENCED = experienceOf({
  ...NO_EVENTS,
  "checking-off": CHECKING_OFF_STEPS,
});

// The user's health and experience as two bars with their values.
const meta = preview.meta({
  component: Vitals,
  tags: ["autodocs"],
  args: { health: MAX_HEALTH, experience: EXPERIENCED },
});

export const Full = meta.story({});

export const Half = meta.story({ args: { health: HALF_HEALTH } });

export const Low = meta.story({ args: { health: LOW_HEALTH } });

export const Empty = meta.story({ args: { health: NO_HEALTH } });

export const NewUser = meta.story({
  args: { health: MAX_HEALTH, experience: experienceOf(NO_EVENTS) },
});
