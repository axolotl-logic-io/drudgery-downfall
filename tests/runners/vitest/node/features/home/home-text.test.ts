import { describe, expect, test } from "vitest";
import { t } from "#tests/shared/site-text.ts";

describe("the text of Home", () => {
  test.for([
    [1, "daily", "day"],
    [2, "daily", "days"],
    [1, "weekly", "week"],
    [2, "weekly", "weeks"],
    [1, "monthly", "month"],
    [2, "monthly", "months"],
  ] as const)("streakUnit of %i %s", ([streak, cadence, text]) => {
    expect(t(`cadence.${cadence}.streakUnit`, { count: streak })).toBe(text);
  });
});
