import { describe, expect, test } from "vitest";
import { t } from "#tests/shared/site-text.ts";
import { durationName } from "@/client/features/timer/duration-name.ts";
import { signedWords } from "@/client/shared/utils/signed-words.ts";
import { MINUTES_PER_HOUR } from "@/shared/constants/time.ts";

describe("timer text", () => {
  test.for([
    [1, "1 minute"],
    [10, "10 minutes"],
    [MINUTES_PER_HOUR, "60 minutes (1 hour)"],
    [2 * MINUTES_PER_HOUR, "120 minutes (2 hours)"],
  ] as const)("durationName names %i", ([minutes, text]) => {
    expect(durationName(t, minutes)).toBe(text);
  });

  test.for([
    [-1, "−1 word"],
    [0, "0 words"],
    [1, "+1 word"],
    [2, "+2 words"],
  ] as const)("sprintWords counts %i", ([words, text]) => {
    expect(
      t("timer.sprintWords", {
        signed: signedWords(words),
        count: Math.abs(words),
      }),
    ).toBe(text);
  });
});
