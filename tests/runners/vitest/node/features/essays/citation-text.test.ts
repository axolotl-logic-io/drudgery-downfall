import { describe, expect, test } from "vitest";
import { CITATION_TEXT } from "@/domain/features/essays/citation.ts";
import { CITATION_TEXT_MAX } from "@/shared/constants/essays.ts";

describe("citation text", () => {
  test("is one line that an input of the same length can hold", () => {
    const longest = "x".repeat(CITATION_TEXT_MAX);

    expect(CITATION_TEXT.safeParse(` ${longest} `).data).toBe(longest);
    expect(CITATION_TEXT.safeParse(`${longest}x`).success).toBe(false);
    expect(CITATION_TEXT.safeParse(`${longest.slice(1)}🌊`).success).toBe(
      false,
    );
    expect(CITATION_TEXT.safeParse("Barry\u2028112").success).toBe(false);
    expect(CITATION_TEXT.safeParse(" ").success).toBe(false);
  });
});
