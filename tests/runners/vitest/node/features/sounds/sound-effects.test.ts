// Which sound a gain in experience plays: a chime by the range the gain
// falls in, or a swell for a new circle.
import { describe, expect, test } from "vitest";
import { experienceSound } from "@/components/features/sounds/sound-effects.ts";
import { circleStart } from "@/rules/features/experience/experience.ts";

// Experience well inside circle 10, so gains up to 20 stay in it.
const INSIDE_A_CIRCLE: number = circleStart(10) + 1;
const NEXT_CIRCLE: number = circleStart(11);
// The gain that a check-off gives.
const CHECKED_OFF = 3;

describe("the sound for a gain in experience", () => {
  test("is the smallest for less than a check-off is worth", () => {
    expect(experienceSound(INSIDE_A_CIRCLE, INSIDE_A_CIRCLE + 1)).toBe(
      "small-gain",
    );
    expect(experienceSound(INSIDE_A_CIRCLE, INSIDE_A_CIRCLE + 2)).toBe(
      "small-gain",
    );
  });

  test("is the middle one from a check-off up to less than three check-offs", () => {
    expect(
      experienceSound(INSIDE_A_CIRCLE, INSIDE_A_CIRCLE + CHECKED_OFF),
    ).toBe("middle-gain");
    expect(
      experienceSound(INSIDE_A_CIRCLE, INSIDE_A_CIRCLE + 3 * CHECKED_OFF - 1),
    ).toBe("middle-gain");
  });

  test("is the fullest from three check-offs' worth", () => {
    expect(
      experienceSound(INSIDE_A_CIRCLE, INSIDE_A_CIRCLE + 3 * CHECKED_OFF),
    ).toBe("large-gain");
    expect(experienceSound(INSIDE_A_CIRCLE, INSIDE_A_CIRCLE + 20)).toBe(
      "large-gain",
    );
  });

  test("is a swell instead when the gain reaches a new circle", () => {
    expect(experienceSound(NEXT_CIRCLE - 1, NEXT_CIRCLE)).toBe(
      "circle-reached",
    );
    expect(experienceSound(NEXT_CIRCLE - CHECKED_OFF, NEXT_CIRCLE + 20)).toBe(
      "circle-reached",
    );
  });

  test("is nothing for experience taken back or unchanged", () => {
    expect(
      experienceSound(INSIDE_A_CIRCLE, INSIDE_A_CIRCLE - CHECKED_OFF),
    ).toBeUndefined();
    expect(experienceSound(INSIDE_A_CIRCLE, INSIDE_A_CIRCLE)).toBeUndefined();
  });
});
