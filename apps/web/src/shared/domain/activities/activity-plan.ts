import { z } from "zod";
import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
  SATURDAY,
  SUNDAY,
} from "./activity-hours.ts";

// An activity is a spell in a Schedule passage. The spell's text is its
// name, and its plan says when it takes place, which header color it gives
// while it does, and which task passages it links.

const ACTIVITY_COLORS = [0, 1, 2] as const;
const ACTIVITY_COLOR = z.literal(ACTIVITY_COLORS);
type ActivityColor = z.infer<typeof ACTIVITY_COLOR>;
const MAX_LINKED_PASSAGES = 100;
const CLOCK_MINUTE = z.number().int().min(0).max(LAST_CLOCK_MINUTE);
// A link to a removed passage reads as not found.
const LINK_ID = z.guid().toLowerCase();

function unique(values: readonly unknown[]): boolean {
  return new Set(values).size === values.length;
}

const ACTIVITY_FIELDS = z.object({
  days: z
    .array(z.number().int().min(SUNDAY).max(SATURDAY))
    .min(1)
    .max(EVERY_DAY.length)
    .refine(unique),
  startMinute: CLOCK_MINUTE,
  endMinute: CLOCK_MINUTE,
  passageIds: z.array(LINK_ID).max(MAX_LINKED_PASSAGES).refine(unique),
});

function startsBeforeItEnds({
  startMinute,
  endMinute,
}: {
  readonly startMinute: number;
  readonly endMinute: number;
}): boolean {
  return startMinute < endMinute;
}

// An activity's plan as its editor asks for it. Its passage gives it a
// color.
const ACTIVITY_REQUEST = ACTIVITY_FIELDS.refine(startsBeforeItEnds, {
  path: ["endMinute"],
});
type ActivityRequest = z.infer<typeof ACTIVITY_REQUEST>;

// Older saved plans used 1440 for the end of the day. Fit those ranges into
// the same-day clock so their activities can still be read and edited.
const ACTIVITY_PLAN = ACTIVITY_FIELDS.extend({
  color: ACTIVITY_COLOR,
  endMinute: z
    .number()
    .int()
    .min(0)
    .max(LAST_CLOCK_MINUTE + 1),
})
  .refine(startsBeforeItEnds, { path: ["endMinute"] })
  .transform((plan) => {
    const endMinute = Math.min(plan.endMinute, LAST_CLOCK_MINUTE);
    return {
      ...plan,
      startMinute: Math.min(plan.startMinute, endMinute - 1),
      endMinute,
    };
  });
type ActivityPlan = z.infer<typeof ACTIVITY_PLAN>;

// Cycle through the theme's colors using the number of activities already saved.
function activityColor(count: number): ActivityColor {
  return ACTIVITY_COLORS[count % ACTIVITY_COLORS.length] ?? ACTIVITY_COLORS[0];
}

// The plan saved as an activity's spell keeps it, or undefined for a spell
// without one.
function activityPlanOf(saved: unknown): ActivityPlan | undefined {
  return ACTIVITY_PLAN.safeParse(saved).data;
}

function planKey(plan: ActivityPlan | undefined): string {
  if (plan === undefined) {
    return "";
  }
  // The database keeps an object's keys in its own order, so compare the
  // fields in a fixed one.
  return JSON.stringify([
    plan.days,
    plan.startMinute,
    plan.endMinute,
    plan.color,
    plan.passageIds,
  ]);
}

// Whether two saved plans are the same, as two spells without one are.
function sameActivity(first: unknown, second: unknown): boolean {
  return planKey(activityPlanOf(first)) === planKey(activityPlanOf(second));
}

export type { ActivityColor, ActivityPlan, ActivityRequest };
export {
  ACTIVITY_COLOR,
  ACTIVITY_PLAN,
  ACTIVITY_REQUEST,
  activityColor,
  activityPlanOf,
  sameActivity,
};
