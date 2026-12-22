import { expect, test } from "vitest";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import { searchGrimoires } from "@/server/db/features/grimoires/grimoire-search-reads.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { savedParagraph, testEssay } from "./essay-test-kit.ts";

test("search gives each matching essay its own word count, across quests", async () => {
  const owner = await testUser();
  const [first, second] = [
    await testData(owner).quest(),
    await testData(owner).quest(),
  ];
  const river = await testEssay(owner.id, first.id, "River notes");
  const flood = await testEssay(owner.id, first.id, "Flood notes");
  const empty = await testEssay(owner.id, first.id, "Empty notes");
  const levee = await testEssay(owner.id, second.id, "Levee notes");
  const saved = await Promise.all([
    saveParagraph(owner.id, river, { text: "Water rose." }),
    saveParagraph(owner.id, flood, { text: "Water rose a foot." }),
    saveParagraph(owner.id, levee, { text: "The levees held." }),
  ]);
  for (const result of saved) {
    savedParagraph(result);
  }

  const { passages } = await searchGrimoires(owner.id, "notes");
  const found = new Map(passages.map((passage) => [passage.id, passage]));

  expect({
    river: found.get(river.essayId)?.size,
    flood: found.get(flood.essayId)?.size,
    empty: found.get(empty.essayId)?.size,
    levee: found.get(levee.essayId)?.size,
  }).toStrictEqual({ river: 2, flood: 4, empty: 0, levee: 3 });
});
