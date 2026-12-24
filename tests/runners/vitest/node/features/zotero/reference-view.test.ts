import { describe, expect, test } from "vitest";
import { reference } from "#tests/runners/vitest/shared/zotero/reference-test-kit.ts";
import {
  referencesInView,
  withReferenceChange,
} from "@/components/features/zotero/reference-view.ts";

describe("the references in view", () => {
  test("hiding checked references hides one once it is marked, among those a search finds", () => {
    const emma = reference("Austen, Jane", "Emma", { checked: true });
    const persuasion = reference("Austen, Jane", "Persuasion");
    const alice = reference("Carroll, Lewis", "Alice");
    const all = [emma, persuasion, alice];

    expect(referencesInView(all, "Austen", false)).toStrictEqual({
      searched: [emma, persuasion],
      inView: [emma, persuasion],
    });
    expect(referencesInView(all, "Austen", true)).toStrictEqual({
      searched: [emma, persuasion],
      inView: [persuasion],
    });

    const marked = withReferenceChange(all, {
      kind: "mark",
      id: persuasion.id,
      checked: true,
    });

    expect(referencesInView(marked, "", true).inView).toStrictEqual([alice]);
  });
});
