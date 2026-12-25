// Writes of a member who is removed while they wait for the grimoire.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writeOnceRemoved } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  fromHome,
  fromPassage,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import {
  changeAsMember,
  type SharedTask,
  sharedTask,
} from "#tests/runners/vitest/server/shared/shared-task-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  savedPassage,
  testData,
  writeAndReadPassage,
} from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { pinGrimoire } from "@/server/features/grimoires/grimoire-pin-writes.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { grimoirePins } from "@/server/shared/db/tables/grimoire-pins.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";

// What the grimoire's tables hold, and who pinned it, each table's rows in an
// order of their own: Postgres gives them in any order.
async function rowsIn({ grimoire }: SharedTask): Promise<unknown> {
  const db = getDb();
  const tables: readonly (readonly unknown[])[] = await Promise.all([
    db.select().from(tasks).where(eq(tasks.grimoireId, grimoire.id)),
    db.select().from(passages).where(eq(passages.grimoireId, grimoire.id)),
    db.select().from(events).where(eq(events.grimoireId, grimoire.id)),
    db
      .select()
      .from(grimoirePins)
      .where(eq(grimoirePins.grimoireId, grimoire.id)),
  ]);
  return tables.map((rows) =>
    rows.map((row) => JSON.stringify(row)).toSorted(),
  );
}

describe("a write that waits for the grimoire", () => {
  test.for([
    {
      write: "a check-off from its passage",
      start: (shared: SharedTask) => fromPassage(shared.member, shared, true),
      answer: { kind: "missing" },
    },
    {
      write: "a check-off from Home",
      start: (shared: SharedTask) => fromHome(shared.member, shared, true),
      answer: { kind: "missing" },
    },
    {
      write: "an add",
      start: (shared: SharedTask) =>
        changeAsMember(shared, { kind: "add", text: "Run" }),
      answer: { kind: "missing" },
    },
    {
      write: "an edit",
      start: (shared: SharedTask) =>
        changeAsMember(shared, {
          kind: "edit",
          id: shared.stretch.id,
          text: "Run",
        }),
      answer: { kind: "missing" },
    },
    {
      write: "a split",
      start: (shared: SharedTask) =>
        changeAsMember(shared, {
          kind: "split",
          id: shared.stretch.id,
          texts: ["Run"],
        }),
      answer: { kind: "missing" },
    },
    {
      write: "a removal",
      start: (shared: SharedTask) =>
        changeAsMember(shared, { kind: "remove", id: shared.stretch.id }),
      answer: { kind: "missing" },
    },
    {
      write: "a new place",
      start: (shared: SharedTask) =>
        changeAsMember(shared, { kind: "place", id: shared.stretch.id }),
      answer: { kind: "missing" },
    },
    {
      write: "an Undo",
      start: (shared: SharedTask) =>
        changeAsMember(shared, { kind: "undo", version: 1 }),
      answer: { kind: "missing" },
    },
    {
      write: "a new passage",
      start: ({ member, grimoire }: SharedTask) =>
        savePassage(member.id, grimoire.id, { name: "Runs", type: "task" }),
      answer: { kind: "missing" },
    },
    {
      write: "a passage's new name",
      start: ({ member, grimoire, passageId }: SharedTask) =>
        savePassage(
          member.id,
          grimoire.id,
          { name: "Runs", type: "task" },
          { passageId },
        ),
      answer: { kind: "missing" },
    },
    {
      write: "a passage's new kind",
      start: ({ member, grimoire, passageId }: SharedTask) =>
        savePassage(
          member.id,
          grimoire.id,
          { name: "Runs", type: "tally" },
          { passageId },
        ),
      answer: { kind: "missing" },
    },
    {
      write: "a passage that moves to the member's own grimoire",
      start: async ({ member, grimoire, passageId }: SharedTask) => {
        const { id } = await testData(member).grimoire();
        return await savePassage(
          member.id,
          grimoire.id,
          { name: "Runs", type: "task" },
          { passageId, destination: id },
        );
      },
      answer: { kind: "missing" },
    },
    {
      write: "a task that moves to the member's own grimoire",
      start: async (shared: SharedTask) => {
        const { id } = await testData(shared.member).grimoire();
        const own = await startingPassages(shared.member.id, id);
        return await changeAsMember(shared, {
          kind: "move",
          id: shared.stretch.id,
          destination: own.tasks.id,
          destinationGrimoire: id,
        });
      },
      answer: { kind: "missing" },
    },
    {
      write: "a passage's pin",
      start: ({ member, grimoire, passageId }: SharedTask) =>
        pinPassage(member.id, grimoire.id, passageId, true),
      answer: "missing",
    },
    {
      write: "a grimoire's pin",
      start: ({ member, grimoire }: SharedTask) =>
        pinGrimoire(member.id, grimoire.id, true),
      answer: "missing",
    },
  ])(
    "saves nothing once its member is removed: $write",
    async ({ start, answer }) => {
      const shared = await sharedTask();
      const before = await rowsIn(shared);

      await expect(
        writeOnceRemoved(shared.member.id, shared.grimoire.id, () =>
          start(shared),
        ),
      ).resolves.toStrictEqual([{ status: "fulfilled", value: answer }]);
      await expect(rowsIn(shared)).resolves.toStrictEqual(before);
    },
  );

  test("saves no tally's total once its member is removed", async () => {
    const { owner, member, grimoire } = await sharedTask();
    const counts = await savedPassage(owner.id, grimoire.id, {
      name: "Counts",
      type: "tally",
    });
    const { passage } = await writeAndReadPassage(
      owner.id,
      grimoire.id,
      counts.id,
      { kind: "add", text: "Pages read" },
    );
    const [tally] = passage?.tasks ?? [];
    requireTestCondition(tally !== undefined, "Missing tally");

    await expect(
      writeOnceRemoved(member.id, grimoire.id, () =>
        writeTallyDay(member.id, grimoire.id, {
          kind: "increment",
          id: tally.id,
          amount: "1",
        }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);
    await expect(
      getDb().select().from(tallyDays).where(eq(tallyDays.taskId, tally.id)),
    ).resolves.toStrictEqual([]);
  });
});
