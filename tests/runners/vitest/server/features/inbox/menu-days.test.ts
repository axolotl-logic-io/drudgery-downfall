import { describe, expect, test } from "vitest";
import { inboxName, readInbox } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { testData, writeAndReadPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";

const MONDAY_NOON = new Date("2026-06-15T12:00:00Z");
const MONDAY = 1;
const OTHER_DAYS = [2, 3, 4, 5, 6, 7];
const TEXT = "Renew passport";

/** What the Menu lists on a Monday when its one task is for these days. */
async function listedOnMonday(
  kind: "habits" | "tasks",
  days: number[],
): Promise<readonly string[]> {
  const user = await testUser();
  const goal = await testData(user).goal();
  const { [kind]: passage } = await startingPassages(user.id, goal.id);
  await writeAndReadPassage(user.id, goal.id, passage.id, {
    kind: "add",
    text: TEXT,
    schedule: { days },
  });
  return (await readInbox(user.id, MONDAY_NOON)).map(inboxName);
}

describe("the days of a task in the Menu", () => {
  test.each([
    { name: "shows on one of its days", days: [MONDAY, 3], listed: [TEXT] },
    { name: "stays out on other days", days: OTHER_DAYS, listed: [] },
    { name: "stays out without days", days: [], listed: [] },
  ])("a one-off task $name", async ({ days, listed }) => {
    await expect(listedOnMonday("tasks", days)).resolves.toStrictEqual(listed);
  });

  test.each([
    { name: "one of its days", days: [MONDAY] },
    { name: "other days", days: OTHER_DAYS },
    { name: "no days", days: [] },
  ])("a repeatable task shows on $name", async ({ days }) => {
    await expect(listedOnMonday("habits", days)).resolves.toStrictEqual([TEXT]);
  });
});
