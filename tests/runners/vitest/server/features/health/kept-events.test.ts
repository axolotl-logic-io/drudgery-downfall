import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { countOf, readActivity } from "#tests/runners/vitest/server/shared/activity-test-kit.ts";
import { healthFrom } from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import {
  testData,
  testEssay,
  writeAndReadPassage,
} from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { removeEssay } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import { MS_PER_HOUR } from "@/shared/constants/time.ts";

const FIRST_WRITING_EVENT_WORDS = 100;

async function ownGoal(): Promise<{
  readonly owner: User;
  readonly goal: Goal;
  readonly tasks: Passage;
}> {
  const owner = await testUser();
  const goal = await testData(owner).goal();
  return {
    owner,
    goal,
    ...(await startingPassages(owner.id, goal.id)),
  };
}

describe("what someone's work earned", () => {
  test("an uncheck takes back the gold of the person who checked the task off, and Undo gives it back", async () => {
    const { owner, member, goal } = await sharedGoal();
    const { tasks: passage } = await startingPassages(member.id, goal.id);
    const added = await writeAndReadPassage(member.id, goal.id, passage.id, {
      kind: "add",
      text: "Pack lunch",
    });
    const task = added.passage?.tasks[0];
    requireTestCondition(task !== undefined, "Missing task");
    await writeAndReadPassage(owner.id, goal.id, passage.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });
    await changeGoalStatus(member.id, goal.id, "deleted");

    expect(await countOf(member.id, "adding")).toBe(1);
    expect(await countOf(owner.id, "checking-off")).toBe(1);

    const { gold } = await readActivityNow(owner.id);

    expect(gold).toBeGreaterThan(0);

    const unchecked = await writeAndReadPassage(member.id, goal.id, passage.id, {
      kind: "check",
      id: task.id,
      checkedOff: false,
    });
    await changeGoalStatus(owner.id, goal.id, "active");

    expect(await countOf(member.id, "adding")).toBe(1);
    expect((await readActivityNow(owner.id)).gold).toBe(0);

    const version = unchecked.passage?.version;
    requireTestCondition(version !== undefined, "Missing version to undo");

    await expect(
      writeAndReadPassage(member.id, goal.id, passage.id, {
        kind: "undo",
        version,
      }),
    ).resolves.toMatchObject({
      kind: "saved",
      passage: { tasks: [{ checkedOff: true }] },
    });
    expect((await readActivityNow(owner.id)).gold).toBe(gold);
    expect(await countOf(member.id, "checking-off")).toBe(0);
  });

  test("removing an essay keeps the gold that its words earned", async () => {
    const { owner, goal } = await ownGoal();
    const address = await testEssay(owner.id, goal.id, "River records");
    const saved = await saveParagraph(owner.id, address, {
      place: { kind: "end" },
      text: "river ".repeat(FIRST_WRITING_EVENT_WORDS),
    });

    expect(saved.kind).toBe("saved");

    const { gold } = await readActivityNow(owner.id);

    expect(gold).toBeGreaterThan(0);
    await expect(removeEssay(owner.id, address)).resolves.toStrictEqual({ kind: "saved" });
    expect((await readActivityNow(owner.id)).gold).toBe(gold);
    expect(await countOf(owner.id, "writing")).toBe(1);
  });

  test("a new user has no gold and no lures", async () => {
    const { gold, bestiary } = await readActivityNow((await testUser()).id);

    expect(gold).toBe(0);
    expect(bestiary.filter(({ locked }) => !locked)).toStrictEqual([]);
  });

  test("removing a task keeps the event for adding it", async () => {
    const { owner, goal, tasks } = await ownGoal();
    const added = await writeAndReadPassage(owner.id, goal.id, tasks.id, {
      kind: "add",
      text: "Sweep the studio",
    });
    const [task] = added.passage?.tasks ?? [];
    requireTestCondition(task !== undefined, "Missing task");

    await expect(
      writeAndReadPassage(owner.id, goal.id, tasks.id, {
        kind: "remove",
        id: task.id,
      }),
    ).resolves.toMatchObject({ kind: "saved", passage: { tasks: [] } });
    expect(await countOf(owner.id, "adding")).toBe(1);
  });

  test("events and results from the time of experience give the same health, gold and fights", async () => {
    const user = await testUser();
    const now = new Date();
    const since = new Date(now.getTime() - 3 * MS_PER_HOUR);
    const endedAt = new Date(now.getTime() - MS_PER_HOUR);
    await healthFrom(user, since);
    await seedFight(user, GNOME.id, since, { slainAt: endedAt });
    const old = { userId: user.id, gainedAt: since, recordedAt: since };
    await getDb()
      .insert(events)
      .values([
        { ...old, event: "adding", source: crypto.randomUUID() },
        { ...old, event: "writing", source: crypto.randomUUID() },
        { ...old, event: "checking-off", source: crypto.randomUUID(), gold: 9 },
        { ...old, event: "a-kind-that-is-gone", source: crypto.randomUUID() },
      ]);
    const expected = {
      health: MAX_HEALTH,
      gold: 9 + GNOME.prize,
      skirmish: { isFighting: false, hitPointsLeft: 0, result: { outcome: "slaying" } },
    };
    const before = await readActivity(user.id, now);

    expect(before).toMatchObject(expected);

    await getDb()
      .update(skirmishFighters)
      .set({
        result: {
          outcome: "slaying",
          endedAt: endedAt.toISOString(),
          health: 0,
          damage: GNOME.hitPoints,
          healthAfter: MAX_HEALTH,
          experience: 42,
        },
      })
      .where(eq(skirmishFighters.userId, user.id));
    const after = await readActivity(user.id, now);

    expect(after).toMatchObject(expected);
    expect(after.bestiary).toStrictEqual(before.bestiary);
    expect(after.bestiary.find(({ monster }) => monster.id === GNOME.id)?.slayings).toBe(1);
  });
});
