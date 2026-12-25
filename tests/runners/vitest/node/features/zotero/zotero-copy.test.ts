import { describe, expect, test } from "vitest";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

describe("the copy of Zotero Lists", () => {
  test.for([
    [1, "1 work"],
    [2, "2 works"],
  ] as const)("setup.steps.count counts %i", ([count, text]) => {
    expect(ZOTERO_COPY.setup.steps.count(count)).toBe(text);
  });

  test.for([
    [1, "1 reference"],
    [2, "2 references"],
  ] as const)("list.count counts %i", ([count, text]) => {
    expect(ZOTERO_COPY.list.count(count)).toBe(text);
  });
});
