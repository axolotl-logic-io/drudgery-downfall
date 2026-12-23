import { expect, test } from "vitest";
import { searchGrimoires } from "@/server/features/grimoires/grimoire-search-reads.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

// Days from now, on either side of the 30 quiet days that make one rest.
const DAYS_TO_REST = -31;
const DAYS_TO_STAY = -29;

test("finds grimoires by name, the newest activity first, and marks those that rest", async () => {
  const owner = await testUser();
  const resting = await testData(owner).grimoire(
    "Fern garden",
    await testDatabaseTime(DAYS_TO_REST),
  );
  const recent = await testData(owner).grimoire(
    "FERN walk",
    await testDatabaseTime(DAYS_TO_STAY),
  );
  await testData(owner).grimoire("Moss");

  const { grimoires } = await searchGrimoires(owner.id, "fern");

  expect(grimoires).toMatchObject([
    { grimoire: { id: recent.id }, resting: false },
    { grimoire: { id: resting.id }, resting: true },
  ]);
});
