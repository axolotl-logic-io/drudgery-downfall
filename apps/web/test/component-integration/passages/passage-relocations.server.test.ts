// What follows a passage or a task to another grimoire, or through a change of
// kind: tallies, check-offs, pins, schedules and saved Undo.

import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { MS_PER_DAY } from "@/constants/shared/time.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { savePassageSchedule } from "@/server/features/schedules/schedule-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import {
  passageSchedules,
  passages,
} from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { checkOffAt } from "../../support/test-database/check-off-test-kit.ts";
import {
  savedPassage,
  testData,
} from "../../support/test-database/data-test-kit.ts";
import { checkedNumbers, counts, tasksOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

async function tallyGrimoires(tally: TaskId): Promise<string[]> {
  const rows = await getDb()
    .select({ grimoireId: tallyDays.grimoireId })
    .from(tallyDays)
    .where(eq(tallyDays.taskId, tally));
  return rows.map(({ grimoireId }) => grimoireId);
}

describe("what a moved passage keeps", () => {
  test("a tally passage's totals go with it, and it stays a tally passage", async () => {
    const { owner, origin, destination } = await twoGrimoires();
    const { passage, tally } = await counts(owner.id, origin.id);

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: passage.name, type: "tally" },
        { passageId: passage.id, destination: destination.id },
      ),
    ).resolves.toMatchObject({ id: passage.id, type: "tally" });

    await expect(tallyGrimoires(tally)).resolves.toStrictEqual([
      destination.id,
    ]);
    await expect(tasksOf(passage)).resolves.toMatchObject([
      { id: tally, grimoireId: destination.id, taskNumber: null },
    ]);
  });

  test("a tally passage that moves as Tasks takes the new grimoire's numbers, and keeps its totals", async () => {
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
    ).resolves.toMatchObject({ id: passage.id, type: "task" });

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

  test("a Tasks passage that moves as tallies gives up its last check-offs and leaves the older ones", async () => {
    const {
      owner,
      origin,
      destination,
      tasks: passage,
      task,
    } = await twoGrimoires("daily");
    const now = new Date();
    await checkOffAt(
      owner,
      origin,
      { id: task.id, number: 1 },
      { at: new Date(now.getTime() - MS_PER_DAY), timeZone: "UTC" },
      { at: now, timeZone: "UTC" },
    );
    await testData(owner).task(origin, "Listen to the podcast");

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: "Practice", type: "tally" },
        { passageId: passage.id, destination: destination.id },
      ),
    ).resolves.toMatchObject({ id: passage.id, type: "tally" });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    await expect(checkedNumbers(destination)).resolves.toStrictEqual([]);
    await expect(tasksOf(passage)).resolves.toMatchObject([
      {
        id: task.id,
        grimoireId: destination.id,
        taskNumber: null,
        checkedOff: false,
        checkedOffOn: null,
        recurring: false,
      },
      { text: "Listen to the podcast", taskNumber: null },
    ]);
  });

  test("it arrives last and unpinned, with its schedules and without the Undo of its earlier changes", async () => {
    const { owner, origin, destination, tasks: passage } = await twoGrimoires();
    await savePassageSchedule(
      owner.id,
      { grimoireId: origin.id, passageId: passage.id },
      { days: [1], startMinute: 60, endMinute: 120, color: 1 },
    );

    const moved = await savedPassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "task" },
      { passageId: passage.id, destination: destination.id },
    );

    const db = getDb();
    const [row] = await db
      .select()
      .from(passages)
      .where(eq(passages.id, passage.id));

    expect(row).toMatchObject({
      grimoireId: destination.id,
      position: 2,
      pinnedPosition: null,
      pinnedRow: null,
      version: passage.version + 1,
    });
    expect(moved.position).toBe(2);
    await expect(
      db
        .select({ startMinute: passageSchedules.startMinute })
        .from(passageSchedules)
        .where(eq(passageSchedules.passageId, passage.id)),
    ).resolves.toStrictEqual([{ startMinute: 60 }]);
    await expect(
      db
        .select({ inverse: passageChanges.inverse })
        .from(passageChanges)
        .where(eq(passageChanges.passageId, passage.id)),
    ).resolves.toStrictEqual([{ inverse: null }]);
  });

  test("the first passage of a grimoire is pinned there", async () => {
    const { owner, origin, destination, tasks: passage } = await twoGrimoires();
    const db = getDb();
    await db.delete(passages).where(eq(passages.grimoireId, destination.id));

    await savePassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "task" },
      { passageId: passage.id, destination: destination.id },
    );

    await expect(
      db
        .select({
          position: passages.position,
          pinnedPosition: passages.pinnedPosition,
        })
        .from(passages)
        .where(eq(passages.id, passage.id)),
    ).resolves.toStrictEqual([{ position: 0, pinnedPosition: 0 }]);
  });

  test("a second move keeps where and when its check-offs were first earned", async () => {
    const {
      owner,
      origin,
      destination,
      tasks: passage,
      task,
    } = await twoGrimoires("daily");
    await testData(owner).task(destination, "Review flashcards");
    const third = await testData(owner).grimoire("Travel");
    await writePassageContents(owner.id, origin.id, passage.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });
    async function moveTo(from: Grimoire, to: Grimoire): Promise<unknown> {
      await savedPassage(
        owner.id,
        from.id,
        { name: "Practice", type: "task" },
        { passageId: passage.id, destination: to.id },
      );
      const rows = await getDb()
        .select()
        .from(events)
        .where(eq(events.event, "checking-off"));
      return rows
        .filter(({ userId }) => userId === owner.id)
        .map(({ grimoireId, source, earnedGrimoireId, earnedSource }) => ({
          grimoireId,
          source,
          earnedGrimoireId,
          earnedSource,
        }));
    }
    const earned = { earnedGrimoireId: origin.id, earnedSource: "1" };

    await expect(moveTo(origin, destination)).resolves.toStrictEqual([
      { grimoireId: destination.id, source: "2", ...earned },
    ]);
    await expect(moveTo(destination, third)).resolves.toStrictEqual([
      { grimoireId: third.id, source: "1", ...earned },
    ]);
  });
});

describe("a passage that changes kind", () => {
  test("keeps its place, pin and older check-offs, and ends the Undo of its earlier changes", async () => {
    const { owner, origin, tasks: passage, task } = await twoGrimoires("daily");
    const now = new Date();
    await checkOffAt(
      owner,
      origin,
      { id: task.id, number: 1 },
      { at: new Date(now.getTime() - MS_PER_DAY), timeZone: "UTC" },
      { at: now, timeZone: "UTC" },
    );

    await savePassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "tally" },
      { passageId: passage.id },
    );

    const [row] = await getDb()
      .select()
      .from(passages)
      .where(eq(passages.id, passage.id));

    expect(row).toMatchObject({
      name: "Practice",
      type: "tally",
      position: 0,
      pinnedPosition: 0,
    });
    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    await expect(
      writePassageContents(owner.id, origin.id, passage.id, {
        kind: "undo",
        version: 1,
      }),
    ).resolves.toStrictEqual({ kind: "unchanged" });

    // Its tasks take new numbers when it becomes a Tasks passage again.
    await savePassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "task" },
      { passageId: passage.id },
    );

    await expect(tasksOf(passage)).resolves.toMatchObject([
      { id: task.id, taskNumber: 2, recurring: false, movedAt: null },
    ]);
  });

  test("can't be an essay or a Zotero List, or become one", async () => {
    const { owner, origin, tasks: passage } = await twoGrimoires();
    const essay = await savedPassage(owner.id, origin.id, {
      name: "Draft",
      type: "essay",
    });

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: "Draft", type: "task" },
        { passageId: essay.id },
      ),
    ).resolves.toBe("missing");
    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: passage.name, type: "essay" },
        { passageId: passage.id },
      ),
    ).resolves.toBe("missing");
    // A name that is taken is the problem to show first.
    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: passage.name, type: "task" },
        { passageId: essay.id },
      ),
    ).resolves.toMatchObject({ kind: "name-taken" });
  });
});
