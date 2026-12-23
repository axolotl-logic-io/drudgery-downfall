import { describe, expect, test } from "vitest";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { GNOME } from "../../support/fights-test-kit.ts";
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
import { readActivity } from "../../support/test-database/experience-test-kit.ts";
import { seedFight } from "../../support/test-database/fight-test-kit.ts";
import {
  readPassages,
  readTasksNow,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { historyOf } from "../streaks/streak-test-kit.ts";
import {
  tagsExpiredBy,
  tagsKeptBy,
} from "../test-database/read-cache-test-kit.ts";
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
      writePassageContents(owner.id, origin.id, tasks.id, change),
    ).resolves.toMatchObject({ kind: "missing" });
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

  test("moving between shared grimoires changes who sees the task and expires both passages", async () => {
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

  test("a moved recurring check-off keeps its streak and experience and counts only in the original fight", async () => {
    const { owner, origin, destination, tasks, incoming, task } =
      await twoGrimoires("weekly");
    const now = await testDatabaseTime();
    await saveTimeZone(owner.id, noonZone(now));
    const member = await testUser();
    await addMember(owner, destination.id, member);
    await testData(owner).task(destination, "Review flashcards");
    await seedFight(owner, GNOME.id, now);
    await seedFight(member, GNOME.id, now);

    await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });
    const afterCheck = await testDatabaseTime();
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
});

describe("moving a task", () => {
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
