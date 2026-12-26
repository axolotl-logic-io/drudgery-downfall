import { expect, test } from "vitest";
import { signedWords } from "@/client/shared/utils/signed-words.ts";

const THOUSAND = 1000;

test.for([
  [-THOUSAND, "−1,000"],
  [0, "0"],
  [THOUSAND, "+1,000"],
] as const)("signedWords signs %i", ([words, text]) => {
  expect(signedWords(words)).toBe(text);
});
