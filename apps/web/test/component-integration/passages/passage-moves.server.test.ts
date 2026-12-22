import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import type { Task } from "@/domain/passages/task.ts";
import { saveTimeZone } from "@/server/db/features/accounts/users-writes.ts";
import { changeGrimoireStatus } from "@/server/db/features/grimoires/grimoire-writes.ts";
import { readMoveGrimoires } from "@/server/db/features/passages/passage-move-reads.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { readTasksNow } from "@/server/db/features/passages/task-reads.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { markTaskPeriod } from "@/server/db/features/streaks/streak-writes.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { events } from "@/server/db/tables/events.ts";
import { addDays } from "@/shared/rules/streaks/streaks.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  noonZone,
  testDatabaseTime,
} from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { historyOf } from "../streaks/streak-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

describe("the quests a passage or task can move to", () => {
  test("are the Active ones and the current one, newest first, and another person's new passage expires them", async () => {
    const { owner, origin, destination } = await twoGrimoires();
    const member = await testUser();
    await addMember(owner, origin.id, member);
    await changeGrimoireStatus(owner.id, origin.id, "deleted");

    async function choicesFrom(current: Grimoire): Promise<string[]> {
      const choices = await readMoveGrimoires(owner.id, current.id);
      return choices.map(({ name }) => name);
    }

    await expect(choicesFrom(destination)).resolves.toStrictEqual([
      destination.name,
    ]);
    await expect(choicesFrom(origin)).resolves.toStrictEqual([
      destination.name,
      origin.name,
    ]);

    await changeGrimoireStatus(owner.id, origin.id, "active");

    await expect(
      doesWriteExpireRead(
        () => readMoveGrimoires(owner.id, destination.id),
        () =>
          savePassage(member.id, origin.id, { name: "Visas", type: "task" }),
      ),
    ).resolves.toBe(true);
  });
});

describe("use_case_move_passage", () => {
  test("all tasks keep their checkmarks and repeat when their list moves, in saved order with new task numbers", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires("weekly");
    const second = await testData(owner).task(origin, "Listen to the podcast");
    await testData(owner).task(destination, "Review flashcards");
    await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: "Practice", type: "task" },
        { listId: tasks.id, destination: destination.id },
      ),
    ).resolves.toMatchObject({ id: tasks.id, name: "Practice" });
    await expect(
      readTasksNow(owner.id, origin.id, tasks.id),
    ).resolves.toStrictEqual([]);
    expect((await readPassages(owner.id, destination.id)).at(-1)?.id).toBe(
      tasks.id,
    );
    await expect(
      readTasksNow(owner.id, destination.id, tasks.id),
    ).resolves.toMatchObject([
      {
        id: task.id,
        taskNumber: 2,
        recurring: true,
        cadence: "weekly",
        checkedOff: true,
      },
      { id: second.id, taskNumber: 3 },
    ]);
    await expect(
      readTasksNow(owner.id, destination.id, incoming.id),
    ).resolves.toMatchObject([{ text: "Review flashcards" }]);
  });

  test("a moved list's check-offs follow their tasks to numbers that other tasks had", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires("daily");
    const now = await testDatabaseTime();
    await saveTimeZone(owner.id, noonZone(now));
    const data = testData(owner);
    const second = await data.task(origin, "Listen to the podcast", "daily");
    await data.task(origin, "Read a chapter", "daily");
    const flashcards = await data.task(
      destination,
      "Review flashcards",
      "daily",
    );
    const today = (await historyOf(owner, origin, now))?.today;
    requireTestCondition(today !== undefined, "The quest has a history");
    const [first, yesterday] = [addDays(today, -2), addDays(today, -1)];
    async function mark(
      quest: Grimoire,
      { taskNumber }: Task,
      date: string,
    ): Promise<void> {
      requireTestCondition(taskNumber !== null, "The task has a number");
      await expect(
        markTaskPeriod(owner.id, quest.id, {
          number: taskNumber,
          date,
          done: true,
        }),
      ).resolves.toMatchObject({ result: "saved" });
    }
    await mark(origin, task, first);
    await mark(origin, second, yesterday);
    await mark(origin, second, today);
    await mark(destination, flashcards, yesterday);

    await savePassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "task" },
      { listId: tasks.id, destination: destination.id },
    );

    const history = await historyOf(
      owner,
      destination,
      await testDatabaseTime(),
    );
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
          and(eq(events.questId, origin.id), eq(events.event, "checking-off")),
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

  test("a list can't move to a quest that has a list with its name", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires();

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: ` ${incoming.name.toUpperCase()} `, type: "task" },
        { listId: tasks.id, destination: destination.id },
      ),
    ).resolves.toStrictEqual({
      kind: "name-taken",
      grimoireName: destination.name,
      passageName: incoming.name,
    });
    expect((await readPassages(owner.id, origin.id)).at(0)?.id).toBe(tasks.id);
    await expect(
      readTasksNow(owner.id, origin.id, tasks.id),
    ).resolves.toMatchObject([{ id: task.id }]);
  });
});
