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

describe("the order of references while a move saves", () => {
  const emma = reference("Austen, Jane", "Emma");
  const alice = reference("Carroll, Lewis", "Alice");
  const ulysses = reference("Joyce, James", "Ulysses");
  const all = [emma, alice, ulysses];

  test.for([
    {
      place: "before another reference",
      before: emma.id,
      order: [ulysses, emma, alice],
    },
    { place: "last", before: undefined, order: [emma, alice, ulysses] },
    {
      place: "before a reference that is gone",
      before: reference("Woolf, Virginia", "Orlando").id,
      order: all,
    },
  ])("moves a reference $place", ({ before, order }) => {
    expect(
      withReferenceChange(all, { kind: "move", id: ulysses.id, before }),
    ).toStrictEqual(order);
  });
});
