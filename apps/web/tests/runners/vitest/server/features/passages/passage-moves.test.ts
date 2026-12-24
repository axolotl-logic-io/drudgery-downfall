import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { savePassageSchedule } from "@/server/features/schedules/schedule-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import {
  passageSchedules,
  passages,
} from "@/server/shared/db/tables/passages.ts";
import {
  addInvitee,
  addMember,
} from "../../../../../shared/stored-members-test-kit.ts";
import {
  savedPassage,
  testData,
} from "../../../../../shared/test-database/data-test-kit.ts";
import {
  readMoveGrimoires,
  readPassages,
  readTasksNow,
} from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";
import { inTurn, lockGrimoire } from "../../shared/lock-test-kit.ts";
import { doesWriteExpireRead } from "../../shared/read-cache-test-kit.ts";
import { tasksOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

describe("the grimoires a passage or task can move to", () => {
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

describe("moving a passage to another grimoire", () => {
  test("both grimoires must be open and the destination must be Active", async () => {
    const { owner, origin, destination, tasks, task } = await twoGrimoires();
    const member = await testUser();
    await addMember(owner, origin.id, member);
    await addInvitee(owner, destination.id, member);

    await expect(
      savePassage(
        member.id,
        origin.id,
        { name: tasks.name, type: "task" },
        { passageId: tasks.id, destination: destination.id },
      ),
    ).resolves.toBe("missing");

    await changeGrimoireStatus(owner.id, destination.id, "deleted");

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: tasks.name, type: "task" },
        { passageId: tasks.id, destination: destination.id },
      ),
    ).resolves.toBe("missing");
    await expect(
      readTasksNow(owner.id, origin.id, tasks.id),
    ).resolves.toMatchObject([{ id: task.id }]);
  });

  test("is refused when that grimoire has a passage with its name", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires();

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: ` ${incoming.name.toUpperCase()} `, type: "task" },
        { passageId: tasks.id, destination: destination.id },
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

  test("keeps its tasks' order, checkmarks and cadence, and gives them new task numbers", async () => {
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
        { passageId: tasks.id, destination: destination.id },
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

  test("puts it last and unpinned, with its schedules and without the Undo of its earlier changes", async () => {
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

  test("pins it when it is that grimoire's first passage", async () => {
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

  test("takes a task added just before with it, with a number of the new grimoire", async () => {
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

  test("puts it in the first of two grimoires it is sent to at once", async () => {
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
});
