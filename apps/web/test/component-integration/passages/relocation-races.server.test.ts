// Changes that meet a passage's move, its new kind, a new order or a split.
// Both wait for the grimoire, and the later one acts on what the first saved.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { NamedPassageSettings } from "@/domain/features/passages/passage.ts";
import type { TaskChange, TaskId } from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  inTurn,
  lockGrimoire,
} from "../../support/test-database/lock-test-kit.ts";
import { counts, tasksOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

describe("a task added just before its passage", () => {
  test("moves goes with it, and takes a number of the new grimoire", async () => {
    const { owner, origin, destination, tasks, task } = await twoGrimoires();

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, origin.id),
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
            { passageId: tasks.id, destination: destination.id },
          ),
      ),
    ).resolves.toMatchObject([
      { value: { kind: "saved" } },
      { value: { id: tasks.id, name: "Trips" } },
    ]);

    await expect(tasksOf(tasks)).resolves.toMatchObject([
      { id: task.id, grimoireId: destination.id, taskNumber: 1 },
      { text: "Run", grimoireId: destination.id, taskNumber: 2 },
    ]);
  });

  test("changes kind becomes a tally too", async () => {
    const { owner, origin, tasks, task } = await twoGrimoires();
    const settings: NamedPassageSettings = { name: "Counts", type: "tally" };

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, origin.id),
        () =>
          writePassageContents(owner.id, origin.id, tasks.id, {
            kind: "add",
            text: "Run",
          }),
        () =>
          savePassage(owner.id, origin.id, settings, { passageId: tasks.id }),
      ),
    ).resolves.toMatchObject([
      { value: { kind: "saved" } },
      { value: settings },
    ]);

    await expect(tasksOf(tasks)).resolves.toMatchObject([
      { id: task.id, taskNumber: null },
      { text: "Run", taskNumber: null },
    ]);
  });
});

test("a tally's total saved just before its passage moves goes with it", async () => {
  const { owner, origin, destination } = await twoGrimoires();
  const { passage, tally } = await counts(owner.id, origin.id);
  await getDb().delete(tallyDays).where(eq(tallyDays.taskId, tally));

  await expect(
    inTurn(
      (tx) => lockGrimoire(tx, origin.id),
      () => writeTallyDay(owner.id, origin.id, { id: tally, amount: "7" }),
      () =>
        savePassage(
          owner.id,
          origin.id,
          { name: passage.name, type: "tally" },
          { passageId: passage.id, destination: destination.id },
        ),
    ),
  ).resolves.toMatchObject([{ value: "saved" }, { value: { id: passage.id } }]);

  await expect(
    getDb()
      .select({ grimoireId: tallyDays.grimoireId })
      .from(tallyDays)
      .where(eq(tallyDays.taskId, tally)),
  ).resolves.toStrictEqual([{ grimoireId: destination.id }]);
});

test("a passage that two moves send to different grimoires goes to the first", async () => {
  const { owner, origin, destination, tasks, task } = await twoGrimoires();
  const other = await testData(owner).grimoire("Garden");
  function move(to: GrimoireId): Promise<unknown> {
    return savePassage(
      owner.id,
      origin.id,
      { name: "Trips", type: "task" },
      { passageId: tasks.id, destination: to },
    );
  }

  await expect(
    inTurn(
      (tx) => lockGrimoire(tx, origin.id),
      () => move(destination.id),
      () => move(other.id),
    ),
  ).resolves.toMatchObject([
    { value: { id: tasks.id } },
    { status: "fulfilled", value: "missing" },
  ]);

  await expect(tasksOf(tasks)).resolves.toMatchObject([
    { id: task.id, grimoireId: destination.id },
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
    "gives each task a place of its own beside adds: $name",
    async ({ change, together }) => {
      const { owner, origin, tasks, task } = await twoGrimoires();
      function write(body: TaskChange): Promise<unknown> {
        return writePassageContents(owner.id, origin.id, tasks.id, body);
      }

      await inTurn(
        (tx) => lockGrimoire(tx, origin.id),
        () => write({ kind: "add", text: "Mix" }),
        () => write({ kind: "add", text: "Proof" }),
        () => write(change(task.id)),
      );

      const placed = await tasksOf(tasks);
      const texts = placed.map(({ text }) => text);
      const start = texts.indexOf(together[0] ?? "");

      expect(texts).toHaveLength(together.length + 2);
      expect(new Set(texts)).toStrictEqual(
        new Set([...together, "Mix", "Proof"]),
      );
      expect(texts.slice(start, start + together.length)).toStrictEqual(
        together,
      );
      expect(placed.map(({ position }) => position)).toStrictEqual([
        ...texts.keys(),
      ]);
    },
  );
});
