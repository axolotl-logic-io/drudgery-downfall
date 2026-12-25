import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  inTurn,
  lockGrimoire,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { counts, tasksOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

async function tallyGrimoires(tally: TaskId): Promise<string[]> {
  const rows = await getDb()
    .select({ grimoireId: tallyDays.grimoireId })
    .from(tallyDays)
    .where(eq(tallyDays.taskId, tally));
  return rows.map(({ grimoireId }) => grimoireId);
}

describe("a tally passage that moves to another grimoire", () => {
  test("keeps its totals and its kind", async () => {
    const { owner, origin, destination } = await twoGrimoires();
    const { passage, tally } = await counts(owner.id, origin.id);

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: passage.name, type: "tally" },
        { passageId: passage.id, destination: destination.id },
      ),
    ).resolves.toMatchObject({ passage: { id: passage.id, type: "tally" } });

    await expect(tallyGrimoires(tally)).resolves.toStrictEqual([
      destination.id,
    ]);
    await expect(tasksOf(passage)).resolves.toMatchObject([
      { id: tally, grimoireId: destination.id, taskNumber: null },
    ]);
  });

  test("takes the new grimoire's numbers as a Tasks passage, and keeps its totals", async () => {
    const { owner, origin, destination } = await twoGrimoires();
    await testData(owner).task(destination, "Review flashcards");
    const { passage, tally } = await counts(owner.id, origin.id);

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: passage.name, type: "task" },
        { passageId: passage.id, destination: destination.id },
      ),
    ).resolves.toMatchObject({ passage: { id: passage.id, type: "task" } });

    await expect(tallyGrimoires(tally)).resolves.toStrictEqual([
      destination.id,
    ]);
    await expect(tasksOf(passage)).resolves.toMatchObject([
      {
        id: tally,
        grimoireId: destination.id,
        taskNumber: 2,
        checkedOff: false,
      },
    ]);
  });

  test("takes a total saved just before with it", async () => {
    const { owner, origin, destination } = await twoGrimoires();
    const { passage, tally } = await counts(owner.id, origin.id);
    await getDb().delete(tallyDays).where(eq(tallyDays.taskId, tally));

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, origin.id),
        () =>
          writeTallyDay(owner.id, origin.id, {
            kind: "increment",
            id: tally,
            amount: "7",
          }),
        () =>
          savePassage(
            owner.id,
            origin.id,
            { name: passage.name, type: "tally" },
            { passageId: passage.id, destination: destination.id },
          ),
      ),
    ).resolves.toMatchObject([
      { value: "saved" },
      { value: { passage: { id: passage.id } } },
    ]);

    await expect(
      getDb()
        .select({ grimoireId: tallyDays.grimoireId })
        .from(tallyDays)
        .where(eq(tallyDays.taskId, tally)),
    ).resolves.toStrictEqual([{ grimoireId: destination.id }]);
  });
});
