import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { readGrimoireTallies } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { TALLY_DAYS } from "@/shared/constants/tallies.ts";
import { addDays } from "@/shared/local-date.ts";
import { increment, tallyOf, writing } from "./tally-test-kit.ts";

test("undoing an increment takes the amount off the day it was counted on, after changes since and after midnight", async () => {
  const { owner, grimoire, words } = await writing();
  const today = (await readGrimoireTallies(owner.id, grimoire.id))?.today ?? "";
  const yesterday = addDays(today, -1);
  function undo(date: string): ReturnType<typeof writeTallyDay> {
    return writeTallyDay(owner.id, grimoire.id, {
      kind: "undo-increment",
      id: words.id,
      date,
      amount: "2.5",
    });
  }

  await expect(increment(owner.id, grimoire.id, words.id, "2.5")).resolves.toStrictEqual({
    kind: "saved",
    date: today,
  });

  await getDb()
    .update(tallyDays)
    .set({ localDate: yesterday })
    .where(eq(tallyDays.taskId, words.id));
  await writeTallyDay(owner.id, grimoire.id, {
    kind: "set",
    id: words.id,
    date: yesterday,
    total: "10",
  });
  await increment(owner.id, grimoire.id, words.id, "4");

  await expect(undo(yesterday)).resolves.toStrictEqual({
    kind: "saved",
    date: yesterday,
  });
  expect((await tallyOf(owner, grimoire))?.days).toStrictEqual([
    { date: yesterday, total: "7.500000" },
    { date: today, total: "4.000000" },
  ]);
  await expect(undo(addDays(today, -TALLY_DAYS))).resolves.toStrictEqual({ kind: "out-of-range" });
});
