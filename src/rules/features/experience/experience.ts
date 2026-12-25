// The weighted sum of recorded events sets the user’s experience and circle.

import { EVENTS } from "@/constants/features/experience/experience.ts";
import {
  CIRCLE_STEP,
  CIRCLE_TITLES,
  EVENT_KIND_WEIGHTS,
} from "@/data/features/experience/experience.ts";
import type {
  CircleTitle,
  Event,
  EventCounts,
  Experience,
} from "@/domain/features/experience/experience.ts";

// The experience circle starts at; circle 1 starts at 0.
function circleStart(circle: number): number {
  return (CIRCLE_STEP * circle * (circle - 1)) / 2;
}

// The circle experience reaches: the largest whose start is at most it.
function circleAt(experience: number): number {
  let circle = 1;
  while (circleStart(circle + 1) <= experience) {
    circle += 1;
  }
  return circle;
}

function titleOf(circle: number): CircleTitle {
  const reached = CIRCLE_TITLES.findLast((entry) => entry.circle <= circle);
  return (reached ?? CIRCLE_TITLES[0]).title;
}

function experienceFrom(
  event: Event,
  counts: EventCounts,
  slayingExperience: number,
): number {
  if (event === "slaying") {
    return slayingExperience;
  }
  return counts[event] * EVENT_KIND_WEIGHTS[event];
}

// Where the counts put a user.
function experienceOf(
  counts: EventCounts,
  slayingExperience: number,
): Experience {
  const experience = EVENTS.reduce(
    (total, event) => total + experienceFrom(event, counts, slayingExperience),
    0,
  );
  const circle = circleAt(experience);
  return {
    counts,
    experience,
    circle,
    circleStart: circleStart(circle),
    nextCircleStart: circleStart(circle + 1),
  };
}

export { circleAt, circleStart, experienceOf, titleOf };
