import { describe, expect, test } from "vitest";
import { formatQuantity } from "@/copy/shared/count.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";
import { signedWords } from "@/copy/shared/signed-words.ts";

const THOUSAND = 1000;

describe("shared copy", () => {
  test.for([
    [0, "0 people"],
    [1, "1 person"],
    [THOUSAND, "1,000 people"],
  ] as const)("formatQuantity counts %i", ([count, text]) => {
    expect(formatQuantity(count, "person", "people")).toBe(text);
  });

  test.for([
    [-THOUSAND, "−1,000"],
    [0, "0"],
    [THOUSAND, "+1,000"],
  ] as const)("signedWords signs %i", ([words, text]) => {
    expect(signedWords(words)).toBe(text);
  });

  test.for([
    ["above", "Place above “Tasks”"],
    ["below", "Place below “Tasks”"],
    ["left", "Place to the left of “Tasks”"],
    ["right", "Place to the right of “Tasks”"],
  ] as const)("a placement %s names the item", ([edge, text]) => {
    expect(REORDER_COPY.place(edge, "Tasks")).toBe(text);
  });
});
