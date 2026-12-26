import { describe, expect, test } from "vitest";
import { noteExcerpt } from "@/client/shared/features/notes/note-excerpt.ts";

const SHOWN = 60;

describe("a note's excerpt", () => {
  test.for([
    ["a short note whole", "Ask about 1801", "Ask about 1801"],
    ["only the first line", "Ask about 1801\nAllen, p. 40", "Ask about 1801"],
    [
      "the start of a long line",
      "x".repeat(SHOWN + 1),
      `${"x".repeat(SHOWN)}…`,
    ],
    [
      "whole emoji at the cut",
      `${"x".repeat(SHOWN - 1)}🌊🌊`,
      `${"x".repeat(SHOWN - 1)}🌊…`,
    ],
  ] as const)("shows %s", ([, text, excerpt]) => {
    expect(noteExcerpt(text)).toBe(excerpt);
  });
});
