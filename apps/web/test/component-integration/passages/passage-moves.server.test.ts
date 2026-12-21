import { describe, expect, test } from "vitest";
import { readActivity } from "@/server/reads/health/health-store.ts";
import { readPassages } from "@/server/reads/passages/passage-reads.ts";
import { readTasksNow } from "@/server/reads/passages/task-reads.ts";
import { readTaskHistory } from "@/server/reads/streaks/streak-reads.ts";
import { saveTimeZone } from "@/server/writes/accounts/users-store.ts";
import { changeGrimoireStatus } from "@/server/writes/grimoires/store.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import { writePassageContents } from "@/server/writes/passages/task-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import { TASK_ID } from "@/shared/domain/passages/task.ts";
import type { Cadence } from "@/shared/domain/streaks/streaks.ts";
import { SKELETON } from "../../support/fights-test-kit.ts";
import {
  addInvitee,
  addMember,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  noonZone,
  testDatabaseTime,
} from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { seedFight } from "../../support/test-database/fight-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  tagsExpiredBy,
  tagsKeptBy,
} from "../test-database/read-cache-test-kit.ts";

async function twoGrimoires(cadence?: Cadence): Promise<{
  readonly owner: User;
  readonly origin: Grimoire;
  readonly destination: Grimoire;
  readonly tasks: Passage;
  readonly incoming: Passage;
  readonly task: Task;
}> {
  const owner = await testUser();
  const data = testData(owner);
  const origin = await data.quest("Life admin");
  const destination = await data.quest("Learn Portuguese");
  const [tasks] = await readPassages(owner.id, origin.id);
  const [incoming] = await readPassages(owner.id, destination.id);
  requireTestCondition(
    tasks !== undefined && incoming !== undefined,
    "Both quests have Tasks",
  );
  const task = await data.task(origin, "Buy a Portuguese phrasebook", cadence);
  return { owner, origin, destination, tasks, incoming, task };
}

describe("use_case_grimoire_passages", () => {
  test("both quests must be open and the destination must be Active", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires();
    const member = await testUser();
    await addMember(owner, origin.id, member);
    await addInvitee(owner, destination.id, member);
    const change = {
      kind: "move",
      id: task.id,
      destination: incoming.id,
      destinationGrimoire: destination.id,
    } as const;

    await expect(
      writePassageContents(member.id, origin.id, tasks.id, change),
    ).resolves.toMatchObject({ result: "missing" });
    await expect(
      savePassage(
        member.id,
        origin.id,
        { name: tasks.name, type: "task" },
        { listId: tasks.id, destination: destination.id },
      ),
    ).resolves.toBeUndefined();

    await changeGrimoireStatus(owner.id, destination.id, "deleted");

    await expect(
      writePassageContents(owner.id, origin.id, tasks.id, change),
    ).resolves.toMatchObject({ result: "missing" });
    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: tasks.name, type: "task" },
        { listId: tasks.id, destination: destination.id },
      ),
    ).resolves.toBeUndefined();
    await expect(
      readTasksNow(owner.id, origin.id, tasks.id),
    ).resolves.toMatchObject([{ id: task.id }]);
  });

  test("moving between shared quests changes who sees the task and expires both scrolls", async () => {
    expect.hasAssertions();

    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires();
    const [mover, oldMember, newMember] = await Promise.all([
      testUser(),
      testUser(),
      testUser(),
    ]);
    await addMember(owner, origin.id, mover);
    await addMember(owner, destination.id, mover);
    await addMember(owner, origin.id, oldMember);
    await addMember(owner, destination.id, newMember);
    const following = await testData(owner).task(origin, "Renew the passport");

    await expect(
      readTasksNow(oldMember.id, origin.id, tasks.id),
    ).resolves.toMatchObject([{ id: task.id }, { id: following.id }]);
    await expect(
      readTasksNow(newMember.id, destination.id, incoming.id),
    ).resolves.toStrictEqual([]);

    const originReads = await tagsKeptBy(() =>
      readTasksNow(oldMember.id, origin.id, tasks.id),
    );
    const destinationReads = await tagsKeptBy(() =>
      readTasksNow(newMember.id, destination.id, incoming.id),
    );
    const expired = await tagsExpiredBy(async () => {
      await expect(
        writePassageContents(mover.id, origin.id, tasks.id, {
          kind: "move",
          id: task.id,
          destination: incoming.id,
          destinationGrimoire: destination.id,
        }),
      ).resolves.toMatchObject({ result: "saved" });
    });

    expect([...originReads].some((tag) => expired.has(tag))).toBe(true);
    expect([...destinationReads].some((tag) => expired.has(tag))).toBe(true);
    await expect(
      readTasksNow(oldMember.id, origin.id, tasks.id),
    ).resolves.toMatchObject([{ id: following.id }]);
    await expect(
      readTasksNow(oldMember.id, destination.id, incoming.id),
    ).resolves.toStrictEqual([]);
    await expect(
      readTasksNow(newMember.id, destination.id, incoming.id),
    ).resolves.toMatchObject([{ id: task.id }]);
  });

  test("a moved recurring check-off keeps its streak and experience and counts only in the original fight", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires("weekly");
    const now = await testDatabaseTime();
    await saveTimeZone(owner.id, noonZone(now));
    const member = await testUser();
    await addMember(owner, destination.id, member);
    await testData(owner).task(destination, "Review flashcards");
    await seedFight(owner, SKELETON.id, now);
    await seedFight(member, SKELETON.id, now);

    await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });
    const afterCheck = await testDatabaseTime();
    const original = await readActivity(owner.id, afterCheck);
    const oldHistory = await readTaskHistory(owner.id, origin.id, afterCheck);
    const checkOff = oldHistory?.checkOffs[0];
    requireTestCondition(
      checkOff !== undefined && original.fight !== undefined,
      "The fight and check-off are present",
    );

    expect(original.fight.hitPointsLeft).toBeLessThan(
      original.fight.monster.hitPoints,
    );

    const moved = await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "move",
      id: task.id,
      destination: incoming.id,
      destinationGrimoire: destination.id,
    });

    requireTestCondition(moved.result === "saved", "The task was moved");
    const sourceAfterMove = (await readPassages(owner.id, origin.id)).find(
      ({ id }) => id === tasks.id,
    );

    expect(sourceAfterMove?.version).toBe(moved.version);

    const afterMove = await testDatabaseTime();
    const oldFight = await readActivity(owner.id, afterMove);
    const newFight = await readActivity(member.id, afterMove);

    expect(oldFight.experience).toStrictEqual(original.experience);
    expect(oldFight.health).toBe(original.health);
    expect(oldFight.fight?.hitPointsLeft).toBe(original.fight.hitPointsLeft);
    expect(newFight.fight?.hitPointsLeft).toBe(SKELETON.hitPoints);
    await expect(
      readTaskHistory(member.id, destination.id, afterMove),
    ).resolves.toMatchObject({
      checkOffs: [{ number: 2, dates: checkOff.dates }],
    });
    await expect(
      readTasksNow(member.id, destination.id, incoming.id),
    ).resolves.toMatchObject([
      { text: "Review flashcards" },
      {
        id: task.id,
        taskNumber: 2,
        recurring: true,
        cadence: "weekly",
        checkedOff: true,
      },
    ]);
  });
});

describe("use_case_open_grimoire: a task dragged to another pinned passage", () => {
  // A quest's Tasks with one task, and Ideas with Pack and then Book.
  async function tasksAndIdeas(): Promise<{
    readonly change: (
      listId: Passage["id"],
      change: Parameters<typeof writePassageContents>[3],
    ) => ReturnType<typeof writePassageContents>;
    readonly order: (listId: Passage["id"]) => Promise<readonly string[]>;
    readonly tasks: Passage;
    readonly ideas: Passage;
    readonly task: Task;
    readonly pack: Task;
    readonly book: Task;
  }> {
    const owner = await testUser();
    const data = testData(owner);
    const quest = await data.quest("Trip to Lisbon");
    const [tasks, ideas] = await readPassages(owner.id, quest.id);
    requireTestCondition(
      tasks !== undefined && ideas !== undefined,
      "The quest has Tasks and Ideas",
    );
    function change(
      listId: Passage["id"],
      body: Parameters<typeof writePassageContents>[3],
    ): ReturnType<typeof writePassageContents> {
      return writePassageContents(owner.id, quest.id, listId, body);
    }
    async function order(listId: Passage["id"]): Promise<readonly string[]> {
      const rows = await readTasksNow(owner.id, quest.id, listId);
      return rows.map(({ id }) => id);
    }
    const task = await data.task(quest, "Buy the train tickets");
    await change(ideas.id, { kind: "add", text: "Pack light" });
    await change(ideas.id, { kind: "add", text: "Book a tram tour" });
    const [pack, book] = await readTasksNow(owner.id, quest.id, ideas.id);
    requireTestCondition(
      pack !== undefined && book !== undefined,
      "Ideas has two tasks",
    );
    return { change, order, tasks, ideas, task, pack, book };
  }

  test("lands just before the task it was dropped on, and Undo and Redo keep that place", async () => {
    const { change, order, tasks, ideas, task, pack, book } =
      await tasksAndIdeas();

    const moved = await change(tasks.id, {
      kind: "move",
      id: task.id,
      destination: ideas.id,
      before: book.id,
    });
    requireTestCondition(moved.result === "saved", "The task was moved");

    await expect(order(ideas.id)).resolves.toStrictEqual([
      pack.id,
      task.id,
      book.id,
    ]);

    const undone = await change(tasks.id, {
      kind: "undo",
      version: moved.version,
    });
    requireTestCondition(undone.result === "saved", "The move was undone");

    await expect(order(tasks.id)).resolves.toStrictEqual([task.id]);
    await expect(order(ideas.id)).resolves.toStrictEqual([pack.id, book.id]);

    await change(tasks.id, { kind: "redo", version: undone.version });

    await expect(order(tasks.id)).resolves.toStrictEqual([]);
    await expect(order(ideas.id)).resolves.toStrictEqual([
      pack.id,
      task.id,
      book.id,
    ]);
  });

  test("goes to the end when the task it was dropped on isn't in that passage", async () => {
    const { change, order, tasks, ideas, task, pack, book } =
      await tasksAndIdeas();
    await change(tasks.id, { kind: "add", text: "Renew the passport" });
    const [, passport] = await order(tasks.id);
    requireTestCondition(passport !== undefined, "Tasks has a second task");

    const moved = await change(tasks.id, {
      kind: "move",
      id: task.id,
      destination: ideas.id,
      before: TASK_ID.parse(passport),
    });

    expect(moved.result).toBe("saved");
    await expect(order(ideas.id)).resolves.toStrictEqual([
      pack.id,
      book.id,
      task.id,
    ]);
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

  test("a task move can be undone and redone across both scroll versions", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires();
    const moved = await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "move",
      id: task.id,
      destination: incoming.id,
      destinationGrimoire: destination.id,
    });

    expect(moved.result).toBe("saved");

    const destinationAfterMove = (
      await readPassages(owner.id, destination.id)
    ).find(({ id }) => id === incoming.id);
    requireTestCondition(
      destinationAfterMove !== undefined,
      "The destination scroll was read",
    );

    const undone = await writePassageContents(
      owner.id,
      destination.id,
      incoming.id,
      {
        kind: "undo",
        version: destinationAfterMove.version,
      },
    );

    expect(undone).toMatchObject({
      result: "saved",
      version: destinationAfterMove.version + 1,
    });
    await expect(
      readTasksNow(owner.id, origin.id, tasks.id),
    ).resolves.toMatchObject([{ id: task.id, taskNumber: 1 }]);
    await expect(
      readTasksNow(owner.id, destination.id, incoming.id),
    ).resolves.toStrictEqual([]);

    const sourceAfterUndo = (await readPassages(owner.id, origin.id)).find(
      ({ id }) => id === tasks.id,
    );
    requireTestCondition(
      sourceAfterUndo !== undefined,
      "The source scroll was read",
    );
    const redone = await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "redo",
      version: sourceAfterUndo.version,
    });

    expect(redone.result).toBe("saved");
    await expect(
      readTasksNow(owner.id, origin.id, tasks.id),
    ).resolves.toStrictEqual([]);
    await expect(
      readTasksNow(owner.id, destination.id, incoming.id),
    ).resolves.toMatchObject([{ id: task.id, taskNumber: 1 }]);
  });

  test("undo leaves a moved task in place after its destination changes", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires();
    await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "move",
      id: task.id,
      destination: incoming.id,
      destinationGrimoire: destination.id,
    });
    const sourceAfterMove = (await readPassages(owner.id, origin.id)).find(
      ({ id }) => id === tasks.id,
    );
    requireTestCondition(
      sourceAfterMove !== undefined,
      "The source scroll was read",
    );
    await writePassageContents(owner.id, destination.id, incoming.id, {
      kind: "edit",
      id: task.id,
      text: "Buy the Portuguese phrasebook",
    });

    const staleUndo = await writePassageContents(
      owner.id,
      origin.id,
      tasks.id,
      {
        kind: "undo",
        version: sourceAfterMove.version,
      },
    );

    expect(staleUndo.result).toBe("unchanged");
    await expect(
      readTasksNow(owner.id, origin.id, tasks.id),
    ).resolves.toStrictEqual([]);
    await expect(
      readTasksNow(owner.id, destination.id, incoming.id),
    ).resolves.toMatchObject([
      { id: task.id, text: "Buy the Portuguese phrasebook" },
    ]);
  });
});
