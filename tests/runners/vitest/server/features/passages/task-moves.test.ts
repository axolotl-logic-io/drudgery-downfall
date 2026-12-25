import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readActivity } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  tagsExpiredBy,
  tagsKeptBy,
} from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { checkOffAt } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { historyOf } from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import {
  addInvitee,
  addMember,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { MS_PER_DAY, MS_PER_MINUTE } from "@/constants/shared/time.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { checkedNumbers, counts, tasksOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

describe("moving a task to another grimoire", () => {
  test("both grimoires must be open and the destination must be Active", async () => {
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
    ).resolves.toMatchObject({ kind: "missing" });

    await changeGrimoireStatus(owner.id, destination.id, "deleted");

    await expect(
      writePassageContents(owner.id, origin.id, tasks.id, change),
    ).resolves.toMatchObject({ kind: "missing" });
    await expect(
      readTasksNow(owner.id, origin.id, tasks.id),
    ).resolves.toMatchObject([{ id: task.id }]);
  });

  test("changes who sees the task and expires both passages", async () => {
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
      ).resolves.toMatchObject({ kind: "saved" });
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

  test("keeps a recurring check-off's streak and experience, and counts only in the original fight", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires("weekly");
    // The database stamps the check-off. A minute on each side keeps it after
    // the fight's start and before the read, however far its clock is from ours.
    const fightStart = new Date(Date.now() - MS_PER_MINUTE);
    const member = await testUser();
    await addMember(owner, destination.id, member);
    await testData(owner).task(destination, "Review flashcards");
    await seedFight(owner, GNOME.id, fightStart);
    await seedFight(member, GNOME.id, fightStart);

    await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });
    const afterCheck = new Date(Date.now() + MS_PER_MINUTE);
    const original = await readActivity(owner.id, afterCheck);
    const oldHistory = await historyOf(owner, origin, afterCheck);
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

    requireTestCondition(moved.kind === "saved", "The task was moved");

    await expect(
      getDb()
        .select({ version: passages.version })
        .from(passages)
        .where(eq(passages.id, tasks.id)),
    ).resolves.toStrictEqual([{ version: moved.version }]);

    const afterMove = new Date(Date.now() + MS_PER_MINUTE);
    const oldFight = await readActivity(owner.id, afterMove);
    const newFight = await readActivity(member.id, afterMove);

    expect(oldFight.experience).toStrictEqual(original.experience);
    expect(oldFight.health).toBe(original.health);
    expect(oldFight.fight?.hitPointsLeft).toBe(original.fight.hitPointsLeft);
    expect(newFight.fight?.hitPointsLeft).toBe(GNOME.hitPoints);

    await expect(
      historyOf(member, destination, afterMove),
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

  test("makes it a tally there, and a task again with the next number", async () => {
    const {
      owner,
      origin,
      destination,
      tasks: passage,
      incoming,
      task,
    } = await twoGrimoires("daily");
    const { passage: tallies, tally } = await counts(owner.id, destination.id);
    await testData(owner).task(destination, "Review flashcards");
    const now = new Date();
    await checkOffAt(
      owner,
      origin,
      { id: task.id, number: 1 },
      { at: new Date(now.getTime() - MS_PER_DAY), timeZone: "UTC" },
      { at: now, timeZone: "UTC" },
    );

    await expect(
      writePassageContents(owner.id, origin.id, passage.id, {
        kind: "move",
        id: task.id,
        destination: tallies.id,
        destinationGrimoire: destination.id,
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    const [, arrived] = await tasksOf(tallies);

    expect(arrived).toMatchObject({
      id: task.id,
      grimoireId: destination.id,
      taskNumber: null,
      checkedOff: false,
      checkedOffOn: null,
      recurring: false,
    });
    expect(arrived?.movedAt).toBeInstanceOf(Date);

    await expect(
      writePassageContents(owner.id, destination.id, tallies.id, {
        kind: "move",
        id: task.id,
        destination: passage.id,
        destinationGrimoire: origin.id,
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(tasksOf(passage)).resolves.toMatchObject([
      { id: task.id, grimoireId: origin.id, taskNumber: 2, checkedOff: false },
    ]);

    await expect(tasksOf(tallies)).resolves.toMatchObject([{ id: tally }]);

    // It is no longer in the tally passage to move from there.
    await expect(
      writePassageContents(owner.id, destination.id, tallies.id, {
        kind: "move",
        id: task.id,
        destination: incoming.id,
      }),
    ).resolves.toStrictEqual({ kind: "missing" });
  });

  test("ends the open Undo and Redo of both passages", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires();
    const from = { grimoireId: origin.id, passageId: tasks.id };
    const to = { grimoireId: destination.id, passageId: incoming.id };
    async function change(
      { grimoireId, passageId }: typeof from,
      body: Parameters<typeof writePassageContents>[3],
    ): Promise<number> {
      const written = await writePassageContents(
        owner.id,
        grimoireId,
        passageId,
        body,
      );
      requireTestCondition(written.kind === "saved", "Nothing was saved");
      return written.version;
    }
    async function openRedo(where: typeof from): Promise<number> {
      const version = await change(where, { kind: "add", text: "Pack" });
      return await change(where, { kind: "undo", version });
    }
    const edited = await change(from, {
      kind: "edit",
      id: task.id,
      text: "Buy a dictionary",
    });
    const redoFrom = await openRedo(from);
    const redoTo = await openRedo(to);

    await change(from, {
      kind: "move",
      id: task.id,
      destination: incoming.id,
      destinationGrimoire: destination.id,
    });

    await expect(
      writePassageContents(owner.id, origin.id, tasks.id, {
        kind: "redo",
        version: redoFrom,
      }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(
      writePassageContents(owner.id, destination.id, incoming.id, {
        kind: "redo",
        version: redoTo,
      }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(
      writePassageContents(owner.id, origin.id, tasks.id, {
        kind: "undo",
        version: edited,
      }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
    await expect(
      readTasksNow(owner.id, destination.id, incoming.id),
    ).resolves.toMatchObject([{ id: task.id, text: "Buy a dictionary" }]);
  });
});
