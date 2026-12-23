// Changes that meet a passage's move, its new kind, a new order or a split.
// Both wait for the quest, and the later one acts on what the first saved.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { NamedPassageSettings } from "@/domain/features/passages/passage.ts";
import type { TaskChange, TaskId } from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { incrementTally } from "@/server/db/features/tallies/tally-writes.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { tallyDays } from "@/server/db/tables/tallies.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  lockGrimoire,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { counts, itemsOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

// Starts the writes in turn while another transaction holds the quest.
function inTurn(
  questId: GrimoireId,
  ...writes: readonly (() => Promise<unknown>)[]
): Promise<PromiseSettledResult<unknown>[]> {
  return writeWhileHeld(
    async (tx, startWrites) => {
      await lockGrimoire(tx, questId);
      await startWrites();
    },
    ...writes,
  );
}

describe("a task added just before its passage", () => {
  test("moves goes with it, and takes a number of the new quest", async () => {
    const { owner, origin, destination, tasks, task } = await twoGrimoires();

    await expect(
      inTurn(
        origin.id,
        () =>
          writePassageContents(owner.id, origin.id, tasks.id, {
            kind: "add",
            text: "Run",
          }),
        () =>
          savePassage(
            owner.id,
            origin.id,
            { name: "Trips", type: "task" },
            { listId: tasks.id, destination: destination.id },
          ),
      ),
    ).resolves.toMatchObject([
      { value: { result: "saved" } },
      { value: { id: tasks.id, name: "Trips" } },
    ]);

    await expect(itemsOf(tasks)).resolves.toMatchObject([
      { id: task.id, questId: destination.id, taskNumber: 1 },
      { text: "Run", questId: destination.id, taskNumber: 2 },
    ]);
  });

  test("changes kind becomes a tally too", async () => {
    const { owner, origin, tasks, task } = await twoGrimoires();
    const settings: NamedPassageSettings = { name: "Counts", type: "tally" };

    await expect(
      inTurn(
        origin.id,
        () =>
          writePassageContents(owner.id, origin.id, tasks.id, {
            kind: "add",
            text: "Run",
          }),
        () => savePassage(owner.id, origin.id, settings, { listId: tasks.id }),
      ),
    ).resolves.toMatchObject([
      { value: { result: "saved" } },
      { value: settings },
    ]);

    await expect(itemsOf(tasks)).resolves.toMatchObject([
      { id: task.id, taskNumber: null },
      { text: "Run", taskNumber: null },
    ]);
  });
});

test("a tally's total saved just before its passage moves goes with it", async () => {
  const { owner, origin, destination } = await twoGrimoires();
  const { list, tally } = await counts(owner.id, origin.id);
  await getDb().delete(tallyDays).where(eq(tallyDays.listItemId, tally));

  await expect(
    inTurn(
      origin.id,
      () => incrementTally(owner.id, origin.id, { id: tally, amount: "7" }),
      () =>
        savePassage(
          owner.id,
          origin.id,
          { name: list.name, type: "tally" },
          { listId: list.id, destination: destination.id },
        ),
    ),
  ).resolves.toMatchObject([{ value: "saved" }, { value: { id: list.id } }]);

  await expect(
    getDb()
      .select({ questId: tallyDays.questId })
      .from(tallyDays)
      .where(eq(tallyDays.listItemId, tally)),
  ).resolves.toStrictEqual([{ questId: destination.id }]);
});

test("a passage that two moves send to different quests goes to the first", async () => {
  const { owner, origin, destination, tasks, task } = await twoGrimoires();
  const other = await testData(owner).quest("Garden");
  function move(to: GrimoireId): Promise<unknown> {
    return savePassage(
      owner.id,
      origin.id,
      { name: "Trips", type: "task" },
      { listId: tasks.id, destination: to },
    );
  }

  await expect(
    inTurn(
      origin.id,
      () => move(destination.id),
      () => move(other.id),
    ),
  ).resolves.toMatchObject([
    { value: { id: tasks.id } },
    { status: "fulfilled", value: undefined },
  ]);

  await expect(itemsOf(tasks)).resolves.toMatchObject([
    { id: task.id, questId: destination.id },
  ]);
});

describe("a change to the places in a passage", () => {
  // Postgres can let waiting writes through in any order, so this checks only
  // what holds in every order. together are the texts that must stay side by
  // side.
  test.each<{
    readonly name: string;
    readonly change: (id: TaskId) => TaskChange;
    readonly together: readonly string[];
  }>([
    {
      name: "a new order",
      change: (id: TaskId) => ({ kind: "place", id }),
      together: ["Buy a Portuguese phrasebook"],
    },
    {
      name: "a split",
      change: (id: TaskId) => ({
        kind: "split",
        id,
        texts: ["One", "Two", "Three"],
      }),
      together: ["One", "Two", "Three"],
    },
  ])(
    "gives each item a place of its own beside adds: $name",
    async ({ change, together }) => {
      const { owner, origin, tasks, task } = await twoGrimoires();
      function write(body: TaskChange): Promise<unknown> {
        return writePassageContents(owner.id, origin.id, tasks.id, body);
      }

      await inTurn(
        origin.id,
        () => write({ kind: "add", text: "Mix" }),
        () => write({ kind: "add", text: "Proof" }),
        () => write(change(task.id)),
      );

      const items = await itemsOf(tasks);
      const texts = items.map(({ text }) => text);
      const start = texts.indexOf(together[0] ?? "");

      expect(texts).toHaveLength(together.length + 2);
      expect(new Set(texts)).toStrictEqual(
        new Set([...together, "Mix", "Proof"]),
      );
      expect(texts.slice(start, start + together.length)).toStrictEqual(
        together,
      );
      expect(items.map(({ position }) => position)).toStrictEqual([
        ...texts.keys(),
      ]);
    },
  );
});
