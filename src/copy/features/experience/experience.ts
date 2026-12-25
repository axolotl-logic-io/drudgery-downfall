import { formatAmount, formatCount } from "@/copy/shared/count.ts";

const EXPERIENCE_COPY = {
  heading: "Experience",
  progressLabel: (next: number): string =>
    `Progress to circle ${formatCount(next)}`,
  worth: (experience: number): string =>
    `+${formatCount(experience)} experience`,
  healthRestored: (health: number): string => `+${formatCount(health)} health`,
  damageDealt: (damage: number): string =>
    `${formatAmount(damage)} damage dealt`,
  circleReached: (circle: number, title: string): string =>
    `Reached circle ${formatCount(circle)} · ${title}`,
  slew: (monster: string): string => `Slew the ${monster}`,
  messageEnd: ". ",
} as const;

export { EXPERIENCE_COPY };
