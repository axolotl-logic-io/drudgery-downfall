import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import {
  testData,
  testEssay,
  writeAndReadPassage,
} from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { removeEssay } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";

const SECOND_CIRCLE_START = 5;
const FIRST_WRITING_EVENT_WORDS = 100;

async function ownGoal(): Promise<{
  readonly owner: User;
  readonly goal: Goal;
  readonly tasks: Passage;
  readonly tallies: Passage;
}> {
  const owner = await testUser();
  const goal = await testData(owner).goal();
  return {
    owner,
    goal,
    ...(await startingPassages(owner.id, goal.id)),
  };
}

describe("experience", () => {
  test("an uncheck takes back the experience of the person who checked the task off, and Undo gives it back", async () => {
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

    expect((await readExperience(member.id)).counts).toMatchObject({
      adding: 1,
    });
    expect((await readExperience(owner.id)).counts["checking-off"]).toBe(1);

    const unchecked = await writeAndReadPassage(member.id, goal.id, passage.id, {
      kind: "check",
      id: task.id,
      checkedOff: false,
    });
    await changeGoalStatus(owner.id, goal.id, "active");

    expect((await readExperience(member.id)).experience).toBe(1);
    expect((await readExperience(owner.id)).experience).toBe(0);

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
    expect((await readExperience(owner.id)).counts["checking-off"]).toBe(1);
    expect((await readExperience(member.id)).counts["checking-off"]).toBe(0);
  });

  test("removing an essay keeps its Writing events", async () => {
    const { owner, goal } = await ownGoal();
    const address = await testEssay(owner.id, goal.id, "River records");
    const before = await readExperience(owner.id);
    const saved = await saveParagraph(owner.id, address, {
      place: { kind: "end" },
      text: "river ".repeat(FIRST_WRITING_EVENT_WORDS),
    });

    expect(saved.kind).toBe("saved");
    await expect(removeEssay(owner.id, address)).resolves.toStrictEqual({ kind: "saved" });
    await expect(readExperience(owner.id)).resolves.toMatchObject({
      counts: { writing: 1 },
      experience: before.experience + 1,
    });
  });

  test("a new user starts at Circle 1 with no events", async () => {
    const user = await testUser();

    await expect(readExperience(user.id)).resolves.toStrictEqual({
      counts: NO_EVENTS,
      experience: 0,
      circle: 1,
      circleStart: 0,
      nextCircleStart: SECOND_CIRCLE_START,
    });
  });

  test("removing a task keeps the experience for adding it", async () => {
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
    expect((await readExperience(owner.id)).counts.adding).toBe(1);
  });
});
