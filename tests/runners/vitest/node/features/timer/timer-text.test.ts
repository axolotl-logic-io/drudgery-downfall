import { describe, expect, test } from "vitest";
import { t } from "#tests/shared/site-text.ts";
import { MINUTES_PER_HOUR } from "@/shared/constants/time.ts";
import { durationName } from "@/web/features/timer/duration-name.ts";

describe("timer text", () => {
  test.for([
    [1, t("timer.minutes", { minutes: 1 })],
    [10, t("timer.minutes", { minutes: 10 })],
    [2 * MINUTES_PER_HOUR, t("timer.wholeHours", { minutes: 2 * MINUTES_PER_HOUR, hours: 2 })],
  ] as const)("durationName names %i", ([minutes, text]) => {
    expect(durationName(t, minutes)).toBe(text);
  });
});
