import { formatCount } from "@/copy/shared/count.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";

const HEALTH_COPY = {
  // The two bars' accessible name.
  heading: "Health and experience",
  health: "Health",
  // After the health, as in "75 / 100".
  outOf: `/ ${formatCount(MAX_HEALTH)}`,
  circle: (circle: number): string => `Circle ${formatCount(circle)}`,
  experienceUnit: "experience",
} as const;

export { HEALTH_COPY };
