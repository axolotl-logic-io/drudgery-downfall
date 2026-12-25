import { formatCount } from "@/copy/shared/count.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";

const HEALTH_COPY = {
  heading: "Health and experience",
  health: "Health",
  outOf: `/ ${formatCount(MAX_HEALTH)}`,
  circle: (circle: number): string => `Circle ${formatCount(circle)}`,
  experienceUnit: "experience",
} as const;

export { HEALTH_COPY };
