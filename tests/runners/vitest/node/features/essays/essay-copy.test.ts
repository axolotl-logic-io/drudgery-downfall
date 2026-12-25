import { describe, expect, test } from "vitest";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";

describe("essay copy", () => {
  test.for([
    [1, "1 word"],
    [2, "2 words"],
  ] as const)("words counts %i", ([count, text]) => {
    expect(ESSAY_COPY.words(count)).toBe(text);
  });

  test.for([
    [1, "1 paragraph"],
    [2, "2 paragraphs"],
  ] as const)("paragraphs counts %i", ([count, text]) => {
    expect(ESSAY_COPY.paragraphs(count)).toBe(text);
  });

  test.for([
    [1, 1, "1 word · 1 paragraph"],
    [10, 2, "10 words · 2 paragraphs"],
  ] as const)("summary counts %i and %i", ([words, paragraphs, text]) => {
    expect(ESSAY_COPY.summary(words, paragraphs)).toBe(text);
  });

  test.for([
    [0, 1, "0 of 1 word"],
    [2, 10, "2 of 10 words"],
  ] as const)("wordGoalProgress shows %i of %i", ([count, goal, text]) => {
    expect(ESSAY_COPY.wordGoalProgress(count, goal)).toBe(text);
  });

  test.for([
    [0, 1, "0 of 1 paragraph"],
    [1, 2, "1 of 2 paragraphs"],
  ] as const)("paragraphGoalProgress shows %i of %i", ([count, goal, text]) => {
    expect(ESSAY_COPY.paragraphGoalProgress(count, goal)).toBe(text);
  });

  test.for([
    [1, "Paragraph goal · 1 paragraph at 150 words each, rounded up."],
    [2, "Paragraph goal · 2 paragraphs at 150 words each, rounded up."],
  ] as const)("paragraphGoalPreview counts %i", ([count, text]) => {
    expect(ESSAY_COPY.paragraphGoalPreview(count)).toBe(text);
  });

  test.for([
    [1, "1 buried reference matches"],
    [2, "2 buried references match"],
  ] as const)("buriedMatches counts %i", ([count, text]) => {
    expect(ESSAY_COPY.buriedMatches(count)).toBe(text);
  });
});
