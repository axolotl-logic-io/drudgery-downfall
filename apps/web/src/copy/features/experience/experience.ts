import { formatAmount, formatCount } from "@/copy/shared/count.ts";

// The notice of a gain, and the bar toward the user's next circle.
const EXPERIENCE_COPY = {
  // The notice's accessible name.
  heading: "Experience",
  // The bar's accessible name.
  progressLabel: (next: number): string =>
    `Progress to circle ${formatCount(next)}`,
  worth: (experience: number): string =>
    `+${formatCount(experience)} experience`,
  healthRestored: (health: number): string => `+${formatCount(health)} health`,
  damageDealt: (damage: number): string =>
    `${formatAmount(damage)} damage dealt`,
  // A gain that reaches a new circle, with that circle's title.
  circleReached: (circle: number, title: string): string =>
    `Reached circle ${formatCount(circle)} · ${title}`,
  slew: (monster: string): string => `Slew the ${monster}`,
  // Ends each message of a gain, for a screen reader.
  messageEnd: ". ",
} as const;

export { EXPERIENCE_COPY };
