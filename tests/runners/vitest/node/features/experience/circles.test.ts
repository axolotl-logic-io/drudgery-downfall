import { describe, expect, test } from "vitest";
import {
  circleAt,
  experienceOf,
  titleOf,
} from "@/rules/features/experience/experience.ts";

const STARTS = [
  { circle: 1, start: 0 },
  { circle: 2, start: 5 },
  { circle: 3, start: 15 },
  { circle: 4, start: 30 },
  { circle: 10, start: 225 },
];

const TITLES = [
  { first: 1, last: 9, title: "Initiate" },
  { first: 10, last: 19, title: "Apprentice" },
  { first: 150, last: 200, title: "Transcendent" },
] as const;

describe("circles", () => {
  test("experience reaches the circle whose start it has passed", () => {
    for (const { circle, start } of STARTS) {
      expect(circleAt(start)).toBe(circle);
      expect(circleAt(start - 1)).toBe(Math.max(1, circle - 1));
    }
  });

  test("circles take their title from the last titled circle reached", () => {
    for (const { first, last, title } of TITLES) {
      expect([titleOf(first), titleOf(last)]).toStrictEqual([title, title]);
    }
  });
});

describe("experience", () => {
  test("events weigh into experience: a task three and a hundred words one", () => {
    const experience = experienceOf(
      {
        adding: 4,
        "checking-off": 1,
        writing: 1,
        slaying: 0,
      },
      0,
    );

    expect(experience).toMatchObject({
      experience: 8,
      circle: 2,
      circleStart: 5,
      nextCircleStart: 15,
    });
  });
});
