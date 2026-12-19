import { Vitals } from "@/server/views/health/vitals.tsx";
import {
  experienceOf,
  NO_EVENTS,
} from "@/shared/domain/experience/experience.ts";
import { MAX_HEALTH } from "@/shared/domain/health/health.ts";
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
  title: "Views/Health/Vitals",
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
