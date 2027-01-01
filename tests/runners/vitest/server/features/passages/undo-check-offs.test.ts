import { and, eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { inTurn, lockGoal } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  checkedByMember,
  checkOffsIn,
  type SharedTask,
  sharedTask,
} from "#tests/runners/vitest/server/shared/shared-task-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { twoGoals } from "./two-goals-test-kit.ts";

async function undo({ owner, goal, passageId }: SharedTask, version: number): Promise<void> {
  const written = await writePassageContents(owner.id, goal.id, passageId, {
    kind: "undo",
    version,
  });
  requireTestCondition(written.kind === "saved", "The Undo was refused");
}

describe("undoing a check-off's change", () => {
  test("takes back the healing of the others in the goal, or gives it again", async () => {
    const shared = await sharedTask();
    const { owner, member, goal } = shared;
    const healing = [{ by: member.id, healed: owner.id }];

    const checked = await checkedByMember(shared, true);

    await expect(checkOffsIn(goal)).resolves.toStrictEqual(healing);

    await undo(shared, checked);

    await expect(checkOffsIn(goal)).resolves.toStrictEqual([]);

    await checkedByMember(shared, true);
    const unchecked = await checkedByMember(shared, false);

    await expect(checkOffsIn(goal)).resolves.toStrictEqual([]);

    await undo(shared, unchecked);

    await expect(checkOffsIn(goal)).resolves.toStrictEqual(healing);
  });

  test("keeps the text edited since, and takes back its author's experience", async () => {
    const shared = await sharedTask();
    const { owner, member, goal, passageId, stretch } = shared;
    async function checkOffCount({ id }: User): Promise<number> {
      return (await readExperience(id)).counts["checking-off"];
    }
    const checked = await checkedByMember(shared, true);
    await writePassageContents(owner.id, goal.id, passageId, {
      kind: "edit",
      id: stretch.id,
      text: "Stretch slowly",
    });

    await undo(shared, checked);

    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toMatchObject([
      { id: stretch.id, text: "Stretch slowly", checkedOff: false },
    ]);
    await expect(checkOffCount(member)).resolves.toBe(0);
  });

  test("gives a check-off back once the goal it was earned in is deleted", async () => {
    const { owner, origin, destination, tasks, incoming, task } = await twoGoals("daily");
    const check = { kind: "check", id: task.id } as const;
    await writePassageContents(owner.id, origin.id, tasks.id, {
      ...check,
      checkedOff: true,
    });
    await writePassageContents(owner.id, origin.id, tasks.id, {
      kind: "move",
      id: task.id,
      destination: incoming.id,
      destinationGoal: destination.id,
    });
    const unchecked = await writePassageContents(owner.id, destination.id, incoming.id, {
      ...check,
      checkedOff: false,
    });
    requireTestCondition(unchecked.kind === "saved", "It stayed checked");
    await getDb().delete(goals).where(eq(goals.id, origin.id));

    await expect(
      writePassageContents(owner.id, destination.id, incoming.id, {
        kind: "undo",
        version: unchecked.version,
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    await expect(
      getDb()
        .select({
          goalId: events.goalId,
          earned: events.earnedGoalId,
        })
        .from(events)
        .where(and(eq(events.userId, owner.id), eq(events.event, "checking-off"))),
    ).resolves.toStrictEqual([{ goalId: destination.id, earned: null }]);
  });

  test("gives a habit's check-off back once the habit is done again", async () => {
    const shared = await sharedTask();
    await checkedByMember(shared, true);
    const unchecked = await checkedByMember(shared, false);
    await checkedByMember(shared, true);

    await expect(
      writePassageContents(shared.owner.id, shared.goal.id, shared.passageId, {
        kind: "undo",
        version: unchecked,
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(checkOffsIn(shared.goal)).resolves.toHaveLength(2);
  });

  test("takes back a habit's check-off from an earlier period, and no other", async () => {
    const shared = await sharedTask();
    const checked = await checkedByMember(shared, true);
    await getDb()
      .update(events)
      .set({ gainedAt: sql`${events.gainedAt} - interval '2 days'` })
      .where(eq(events.goalId, shared.goal.id));
    await checkedByMember(shared, true);
    const undo = { kind: "undo", version: checked } as const;

    await expect(
      writePassageContents(shared.owner.id, shared.goal.id, shared.passageId, undo),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(checkOffsIn(shared.goal)).resolves.toHaveLength(1);
    await expect(
      readTasksNow(shared.owner.id, shared.goal.id, shared.passageId),
    ).resolves.toMatchObject([{ timesToday: 1 }]);
  });
});

describe("an Undo that waits", () => {
  test("for another Undo of the same change is refused, and changes nothing", async () => {
    const shared = await sharedTask();
    const { owner, member, goal, passageId } = shared;
    await checkedByMember(shared, true);
    const unchecked = await checkedByMember(shared, false);
    const change = { kind: "undo", version: unchecked } as const;

    await expect(
      inTurn(
        (tx) => lockGoal(tx, goal.id),
        () => writePassageContents(owner.id, goal.id, passageId, change),
        () => writePassageContents(member.id, goal.id, passageId, change),
      ),
    ).resolves.toStrictEqual([
      {
        status: "fulfilled",
        value: { kind: "saved", version: unchecked + 1 },
      },
      { status: "fulfilled", value: { kind: "unchanged" } },
    ]);
    await expect(checkOffsIn(goal)).resolves.toHaveLength(1);
  });
});
