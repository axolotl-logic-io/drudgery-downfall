import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { checkOffAt } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { historyOf } from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  savedPassage,
  testData,
} from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { MS_PER_DAY } from "@/constants/shared/time.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { addDays } from "@/util/shared/local-date.ts";
import { checkedNumbers, tasksOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

describe("the check-offs of a passage that moves to another grimoire", () => {
  test("follow their tasks to numbers that other tasks had", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires("daily");
    const now = new Date();
    const data = testData(owner);
    const second = await data.task(origin, "Listen to the podcast", "daily");
    await data.task(origin, "Read a chapter", "daily");
    const flashcards = await data.task(
      destination,
      "Review flashcards",
      "daily",
    );
    const today = (await historyOf(owner, origin, now))?.today;
    requireTestCondition(today !== undefined, "The grimoire has a history");
    const [first, yesterday] = [addDays(today, -2), addDays(today, -1)];
    async function mark(
      grimoire: Grimoire,
      { taskNumber }: Task,
      date: string,
    ): Promise<void> {
      requireTestCondition(taskNumber !== null, "The task has a number");
      await expect(
        markTaskPeriod(owner.id, grimoire.id, {
          number: taskNumber,
          date,
          done: true,
        }),
      ).resolves.toMatchObject({ kind: "saved" });
    }
    await mark(origin, task, first);
    await mark(origin, second, yesterday);
    await mark(origin, second, today);
    await mark(destination, flashcards, yesterday);

    await savePassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "task" },
      { passageId: tasks.id, destination: destination.id },
    );

    const history = await historyOf(owner, destination, new Date());
    const checkOffs = history?.checkOffs ?? [];
    const datesByNumber = new Map(
      checkOffs.map(({ number, dates }) => [number, new Set(dates)]),
    );

    expect(datesByNumber).toStrictEqual(
      new Map(
        [[yesterday], [first], [yesterday, today]].map((dates, index) => [
          index + 1,
          new Set(dates),
        ]),
      ),
    );
    await expect(
      getDb()
        .select({ source: events.source })
        .from(events)
        .where(
          and(
            eq(events.grimoireId, origin.id),
            eq(events.event, "checking-off"),
          ),
        ),
    ).resolves.toStrictEqual([]);
    await expect(
      readTasksNow(owner.id, destination.id, tasks.id),
    ).resolves.toMatchObject([
      { id: task.id, taskNumber: 2, checkedOff: false },
      { id: second.id, taskNumber: 3, checkedOff: true },
      { taskNumber: 4, checkedOff: false },
    ]);
    await expect(
      readTasksNow(owner.id, destination.id, incoming.id),
    ).resolves.toMatchObject([{ id: flashcards.id, taskNumber: 1 }]);
  });

  test("keeps where they were first earned through a second move", async () => {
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

  test("lose the last ones when it becomes a tally passage, and leave the older ones", async () => {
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
    ).resolves.toMatchObject({ passage: { id: passage.id, type: "tally" } });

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
});
