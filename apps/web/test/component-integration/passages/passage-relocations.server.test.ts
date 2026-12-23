// What follows a passage or a task to another quest, or through a change of
// kind: tallies, check-offs, pins, schedules and saved Undo.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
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
import { checkedNumbers, counts, itemsOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

async function tallyGrimoires(tally: TaskId): Promise<string[]> {
  const rows = await getDb()
    .select({ questId: tallyDays.questId })
    .from(tallyDays)
    .where(eq(tallyDays.listItemId, tally));
  return rows.map(({ questId }) => questId);
}

const YESTERDAY = 86_400_000;

describe("use_case_move_passage: what a moved passage keeps", () => {
  test("a tally passage's totals go with it, and it stays a tally passage", async () => {
    const { owner, origin, destination } = await twoGrimoires();
    const { list, tally } = await counts(owner.id, origin.id);

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: list.name, type: "tally" },
        { listId: list.id, destination: destination.id },
      ),
    ).resolves.toMatchObject({ id: list.id, type: "tally" });

    await expect(tallyGrimoires(tally)).resolves.toStrictEqual([
      destination.id,
    ]);
    await expect(itemsOf(list)).resolves.toMatchObject([
      { id: tally, questId: destination.id, taskNumber: null },
    ]);
  });

  test("a tally passage that moves as Tasks takes the new quest's numbers, and keeps its totals", async () => {
    const { owner, origin, destination } = await twoGrimoires();
    await testData(owner).task(destination, "Review flashcards");
    const { list, tally } = await counts(owner.id, origin.id);

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: list.name, type: "task" },
        { listId: list.id, destination: destination.id },
      ),
    ).resolves.toMatchObject({ id: list.id, type: "task" });

    await expect(tallyGrimoires(tally)).resolves.toStrictEqual([
      destination.id,
    ]);
    await expect(itemsOf(list)).resolves.toMatchObject([
      { id: tally, questId: destination.id, taskNumber: 2, checkedOff: false },
    ]);
  });

  test("a Tasks passage that moves as tallies gives up its last check-offs and leaves the older ones", async () => {
    const {
      owner,
      origin,
      destination,
      tasks: list,
      task,
    } = await twoGrimoires("daily");
    const now = new Date();
    await checkOffAt(
      owner,
      origin,
      { id: task.id, number: 1 },
      { at: new Date(now.getTime() - YESTERDAY), timeZone: "UTC" },
      { at: now, timeZone: "UTC" },
    );
    await testData(owner).task(origin, "Listen to the podcast");

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: "Practice", type: "tally" },
        { listId: list.id, destination: destination.id },
      ),
    ).resolves.toMatchObject({ id: list.id, type: "tally" });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    await expect(checkedNumbers(destination)).resolves.toStrictEqual([]);
    await expect(itemsOf(list)).resolves.toMatchObject([
      {
        id: task.id,
        questId: destination.id,
        taskNumber: null,
        checkedOff: false,
        checkedOffOn: null,
        recurring: false,
      },
      { text: "Listen to the podcast", taskNumber: null },
    ]);
  });

  test("it arrives last and unpinned, with its schedules and without the Undo of its earlier changes", async () => {
    const { owner, origin, destination, tasks: list } = await twoGrimoires();
    await savePassageSchedule(
      owner.id,
      { questId: origin.id, listId: list.id },
      { days: [1], startMinute: 60, endMinute: 120, color: 1 },
    );

    const moved = await savedPassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "task" },
      { listId: list.id, destination: destination.id },
    );

    const db = getDb();
    const [row] = await db
      .select()
      .from(passages)
      .where(eq(passages.id, list.id));

    expect(row).toMatchObject({
      questId: destination.id,
      position: 2,
      pinnedPosition: null,
      pinnedRow: null,
      version: list.version + 1,
    });
    expect(moved.position).toBe(2);
    await expect(
      db
        .select({ startMinute: passageSchedules.startMinute })
        .from(passageSchedules)
        .where(eq(passageSchedules.listId, list.id)),
    ).resolves.toStrictEqual([{ startMinute: 60 }]);
    await expect(
      db
        .select({ inverse: passageChanges.inverse })
        .from(passageChanges)
        .where(eq(passageChanges.listId, list.id)),
    ).resolves.toStrictEqual([{ inverse: null }]);
  });

  test("the first passage of a quest is pinned there", async () => {
    const { owner, origin, destination, tasks: list } = await twoGrimoires();
    const db = getDb();
    await db.delete(passages).where(eq(passages.questId, destination.id));

    await savePassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "task" },
      { listId: list.id, destination: destination.id },
    );

    await expect(
      db
        .select({
          position: passages.position,
          pinnedPosition: passages.pinnedPosition,
        })
        .from(passages)
        .where(eq(passages.id, list.id)),
    ).resolves.toStrictEqual([{ position: 0, pinnedPosition: 0 }]);
  });

  test("a second move keeps where and when its check-offs were first earned", async () => {
    const {
      owner,
      origin,
      destination,
      tasks: list,
      task,
    } = await twoGrimoires("daily");
    await testData(owner).task(destination, "Review flashcards");
    const third = await testData(owner).quest("Travel");
    await writePassageContents(owner.id, origin.id, list.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });
    async function moveTo(from: Grimoire, to: Grimoire): Promise<unknown> {
      await savedPassage(
        owner.id,
        from.id,
        { name: "Practice", type: "task" },
        { listId: list.id, destination: to.id },
      );
      const rows = await getDb()
        .select()
        .from(events)
        .where(eq(events.event, "checking-off"));
      return rows
        .filter(({ userId }) => userId === owner.id)
        .map(({ questId, source, earnedQuestId, earnedSource }) => ({
          questId,
          source,
          earnedQuestId,
          earnedSource,
        }));
    }
    const earned = { earnedQuestId: origin.id, earnedSource: "1" };

    await expect(moveTo(origin, destination)).resolves.toStrictEqual([
      { questId: destination.id, source: "2", ...earned },
    ]);
    await expect(moveTo(destination, third)).resolves.toStrictEqual([
      { questId: third.id, source: "1", ...earned },
    ]);
  });
});

describe("a passage that changes kind", () => {
  test("keeps its place, pin and older check-offs, and ends the Undo of its earlier changes", async () => {
    const { owner, origin, tasks: list, task } = await twoGrimoires("daily");
    const now = new Date();
    await checkOffAt(
      owner,
      origin,
      { id: task.id, number: 1 },
      { at: new Date(now.getTime() - YESTERDAY), timeZone: "UTC" },
      { at: now, timeZone: "UTC" },
    );

    await savePassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "tally" },
      { listId: list.id },
    );

    const [row] = await getDb()
      .select()
      .from(passages)
      .where(eq(passages.id, list.id));

    expect(row).toMatchObject({
      name: "Practice",
      type: "tally",
      position: 0,
      pinnedPosition: 0,
    });
    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    await expect(
      writePassageContents(owner.id, origin.id, list.id, {
        kind: "undo",
        version: 1,
      }),
    ).resolves.toStrictEqual({ result: "unchanged" });

    // Its tasks take new numbers when it becomes a Tasks passage again.
    await savePassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "task" },
      { listId: list.id },
    );

    await expect(itemsOf(list)).resolves.toMatchObject([
      { id: task.id, taskNumber: 2, recurring: false, movedAt: null },
    ]);
  });

  test("can't be an essay or a Zotero List, or become one", async () => {
    const { owner, origin, tasks: list } = await twoGrimoires();
    const essay = await savedPassage(owner.id, origin.id, {
      name: "Draft",
      type: "essay",
    });

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: "Draft", type: "task" },
        { listId: essay.id },
      ),
    ).resolves.toBeUndefined();
    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: list.name, type: "essay" },
        { listId: list.id },
      ),
    ).resolves.toBeUndefined();
    // A name that is taken is the problem to show first.
    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: list.name, type: "task" },
        { listId: essay.id },
      ),
    ).resolves.toMatchObject({ kind: "name-taken" });
  });
});
