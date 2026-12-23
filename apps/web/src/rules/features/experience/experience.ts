// The weighted sum of recorded events sets the user’s experience and circle.

import { EVENTS } from "@/constants/features/experience/experience.ts";
import {
  CIRCLE_STEP,
  CIRCLE_TITLES,
  EVENT_KIND_WEIGHTS,
} from "@/data/features/experience/experience.ts";
import type {
  CircleTitle,
  CircleTitleStart,
  Event,
  EventCounts,
  EventStanding,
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
  const reached = CIRCLE_TITLES.filter((entry) => entry.circle <= circle);
  return reached.at(-1)?.title ?? "Initiate";
}

// The next circle that starts a new title, or undefined once the user has
// reached the last title.
function nextTitleOf(circle: number): CircleTitleStart | undefined {
  return CIRCLE_TITLES.find((entry) => entry.circle > circle);
}

// How far through their circle the user is, from 0 at its start to 1 at the
// next circle's.
function circleFraction(experience: Experience): number {
  const { circleStart: start, nextCircleStart } = experience;
  return (experience.experience - start) / (nextCircleStart - start);
}

// Each event's counts and the experience they're worth, the most experience
// first. Events worth the same keep EVENTS' order.
function eventsByExperience(
  counts: EventCounts,
  slayingExperience = 0,
): readonly EventStanding[] {
  return EVENTS.map((event) => ({
    event,
    counts: counts[event],
    experience: experienceFrom(event, counts, slayingExperience),
  })).toSorted((a, b) => b.experience - a.experience);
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
function experienceOf(counts: EventCounts, slayingExperience = 0): Experience {
  const experience = EVENTS.reduce(
    (total, event) => total + experienceFrom(event, counts, slayingExperience),
    0,
  );
  const circle = circleAt(experience);
  return {
    counts,
    experience,
    slayingExperience,
    circle,
    title: titleOf(circle),
    circleStart: circleStart(circle),
    nextCircleStart: circleStart(circle + 1),
  };
}

export {
  circleAt,
  circleFraction,
  circleStart,
  eventsByExperience,
  experienceOf,
  nextTitleOf,
  titleOf,
};
