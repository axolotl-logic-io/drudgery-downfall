import { describe, expect, test } from "vitest";
import { sampleNodeId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import { paragraphAt } from "@/web/features/essays/outline-view.ts";

const SECTION: OutlineNode = {
  id: sampleNodeId(),
  kind: "section",
  parentId: null,
  name: "Floods",
};
const [FIRST, SECOND, THIRD] = [paragraph(null), paragraph(SECTION.id), paragraph(SECTION.id)];
const ALMOST_ONE = 1 - Number.EPSILON;

function paragraph(parentId: OutlineNode["parentId"]): OutlineNode {
  return { id: sampleNodeId(), kind: "paragraph", parentId, content: "Marks on the wall." };
}

describe(paragraphAt, () => {
  test.for([0, ALMOST_ONE])("finds none in an essay without paragraphs, at %d", (chance) => {
    expect(paragraphAt([], chance)).toBeUndefined();
    expect(paragraphAt([SECTION], chance)).toBeUndefined();
  });

  test.for([0, 0.5, ALMOST_ONE])("finds the only paragraph, at %d", (chance) => {
    expect(paragraphAt([SECTION, SECOND], chance)).toBe(SECOND.id);
  });

  test.for([
    { chance: 0, expected: FIRST },
    { chance: 0.33, expected: FIRST },
    { chance: 0.34, expected: SECOND },
    { chance: 0.66, expected: SECOND },
    { chance: 0.67, expected: THIRD },
    { chance: ALMOST_ONE, expected: THIRD },
  ])("gives each of three paragraphs a third, at $chance", ({ chance, expected }) => {
    expect(paragraphAt([FIRST, SECTION, SECOND, THIRD], chance)).toBe(expected.id);
  });
});
