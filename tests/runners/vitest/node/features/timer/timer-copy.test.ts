import { describe, expect, test } from "vitest";
import { MINUTES_PER_HOUR } from "@/constants/shared/time.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";

describe("timer copy", () => {
  test.for([
    [1, "1 minute"],
    [10, "10 minutes"],
    [MINUTES_PER_HOUR, "60 minutes (1 hour)"],
    [2 * MINUTES_PER_HOUR, "120 minutes (2 hours)"],
  ] as const)("minutes names %i", ([minutes, text]) => {
    expect(TIMER_COPY.minutes(minutes)).toBe(text);
  });

  test.for([
    [-1, "−1 word"],
    [0, "0 words"],
    [1, "+1 word"],
    [2, "+2 words"],
  ] as const)("sprintWords counts %i", ([words, text]) => {
    expect(TIMER_COPY.sprintWords(words)).toBe(text);
  });
});
