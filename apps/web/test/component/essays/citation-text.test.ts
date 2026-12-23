import { describe, expect, test } from "vitest";
import { CITATION_TEXT_MAX } from "@/constants/features/essays/essays.ts";
import { CITATION_TEXT } from "@/domain/features/essays/citation.ts";

describe("citation text", () => {
  test("is one line that an input of the same length can hold", () => {
    const longest = "x".repeat(CITATION_TEXT_MAX);

    expect(CITATION_TEXT.safeParse(` ${longest} `).data).toBe(longest);
    expect(CITATION_TEXT.safeParse(`${longest}x`).success).toBe(false);
    // An input counts an emoji as 2 characters, so this is 1 too long.
    expect(CITATION_TEXT.safeParse(`${longest.slice(1)}🌊`).success).toBe(
      false,
    );
    expect(CITATION_TEXT.safeParse("Barry\u2028112").success).toBe(false);
    expect(CITATION_TEXT.safeParse(" ").success).toBe(false);
  });
});
