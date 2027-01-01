import { describe, expect, test } from "vitest";
import { inWorksCitedOrder } from "@/server/features/essays/works-cited.ts";

function reference(
  key: string,
  text: string,
): { key: string; entry: { text: string; italic: boolean }[] } {
  return { key, entry: [{ text, italic: false }] };
}

describe(inWorksCitedOrder, () => {
  test("orders by opening words, skipping quotation marks and articles", () => {
    const ordered = inWorksCitedOrder([
      reference("K1", "Zola, Émile. Germinal."),
      reference("K2", "The Wanderer. Anonymous Press, 1850."),
      reference("K3", "“A Study in Red.” Magazine, 1900."),
      reference("K4", "Émile, Jean. Book."),
      reference("K5", "austen, Jane. Emma."),
      reference("K6", "Article 10 of Something."),
      reference("K7", "Article 9 of Something."),
    ]);

    expect(ordered.map(({ key }) => key)).toStrictEqual(["K7", "K6", "K5", "K4", "K3", "K2", "K1"]);
  });

  test("entries that read alike keep one order by key", () => {
    const same = "Baldwin, James. Giovanni's Room.";

    expect(
      inWorksCitedOrder([reference("B", same), reference("A", same)]).map(({ key }) => key),
    ).toStrictEqual(["A", "B"]);
  });
});
