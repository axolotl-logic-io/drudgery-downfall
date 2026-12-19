import { z } from "zod";

const ACTIVITY_COLORS = [0, 1, 2] as const;
const ACTIVITY_COLOR = z.literal(ACTIVITY_COLORS);
const MAX_ACTIVITY_NAME_LENGTH = 80;
const SUNDAY = 0;
const SATURDAY = 6;
const ACTIVITY = z.object({
  id: z.string(),
  name: z.string(),
  start: z.iso.date(),
  end: z.iso.date(),
  days: z.array(z.number().int().min(SUNDAY).max(SATURDAY)),
  color: ACTIVITY_COLOR,
  passageIds: z.array(z.string()),
  taskIds: z.array(z.string()),
});
type Activity = z.infer<typeof ACTIVITY>;
type ActivityActionResult =
  | { readonly kind: "saved" }
  | { readonly kind: "problem"; readonly text: string };

function activityColor(count: number): z.infer<typeof ACTIVITY_COLOR> {
  return ACTIVITY_COLORS[count % ACTIVITY_COLORS.length] ?? ACTIVITY_COLORS[0];
}

function activityMatchesDay(
  activity: Pick<Activity, "start" | "end" | "days">,
  day: string,
): boolean {
  const date = new Date(`${day}T00:00:00.000Z`);
  return (
    activity.start <= day &&
    day <= activity.end &&
    activity.days.includes(date.getUTCDay())
  );
}

export type { Activity, ActivityActionResult };
export {
  ACTIVITY,
  ACTIVITY_COLOR,
  activityColor,
  activityMatchesDay,
  MAX_ACTIVITY_NAME_LENGTH,
};
