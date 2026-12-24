import { describe, expect, test } from "vitest";
import { formatRemaining } from "@/components/features/timer/countdown.ts";
import { MS_PER_HOUR, MS_PER_MINUTE } from "@/constants/shared/time.ts";

const WORK = 50;

describe("a timer's countdown", () => {
  test.for([
    { remainingMs: WORK * MS_PER_MINUTE, shown: "50:00" },
    { remainingMs: 2 * MS_PER_HOUR, shown: "02:00:00" },
    { remainingMs: 60 * MS_PER_MINUTE, shown: "01:00:00" },
    { remainingMs: MS_PER_HOUR - 1, shown: "01:00:00" },
    { remainingMs: 1, shown: "00:01" },
    { remainingMs: 0, shown: "00:00" },
    { remainingMs: -5, shown: "00:00" },
  ])("shows $remainingMs ms as $shown", ({ remainingMs, shown }) => {
    expect(formatRemaining(remainingMs)).toBe(shown);
  });
});
