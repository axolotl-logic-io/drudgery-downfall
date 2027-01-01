import { describe, expect, test } from "vitest";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { taskIdentity } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addInvitee, addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { readGoalsPage } from "@/server/features/goals/goals-page-reads.ts";
import { changeSnoozes } from "@/server/features/inbox/snooze-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { markHabitDay } from "@/server/features/streaks/streak-writes.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { localDate } from "@/shared/local-date.ts";

/** The only suggestion of someone with one active goal. */
async function suggestionFor(user: User): Promise<InboxItem> {
  const { suggestions } = await readGoalsPage(user.id);
  const [suggestion] = suggestions;
  requireTestCondition(
    suggestion !== undefined && suggestions.length === 1,
    "The goal has one suggestion",
  );
  return suggestion;
}

async function check(user: User, item: InboxItem, checkedOff: boolean): Promise<void> {
  requireTestCondition(item.kind === "task", "The suggestion is a task");
  await expect(
    writePassageContents(user.id, item.goal.id, item.passage.id, {
      kind: "check",
      id: item.id,
      checkedOff,
    }),
  ).resolves.toMatchObject({ kind: "saved" });
}

describe("the goals on the Goals page", () => {
  test("are the ones that someone can open, with the newest activity first", async () => {
    const [owner, member] = [await testUser(), await testUser()];
    const older = await testData(owner).goal("Older");
    const newer = await testData(owner).goal("Newer");
    await testData(owner).goal("Private notes");
    await addMember(owner, older.id, member);
    await addMember(owner, newer.id, member);
    const prune = await testData(owner).task(older, "Prune");
    const { tasks } = await startingPassages(member.id, older.id);
    await writePassageContents(member.id, older.id, tasks.id, {
      kind: "check",
      id: prune.id,
      checkedOff: true,
    });

    const { goals } = await readGoalsPage(member.id);

    expect(goals.map(({ id }) => id)).toStrictEqual([older.id, newer.id]);
  });

  test.for([
    { who: "someone with a goal", names: ["Garden"] },
    { who: "someone with no goals", names: [] },
  ])("come with an invitation for $who", async ({ names }) => {
    const [inviter, invited] = [await testUser(), await testUser()];
    const den = await testData(inviter).goal("Fox den");
    await addInvitee(inviter, den.id, invited);
    await Promise.all(names.map((name) => testData(invited).goal(name)));

    const { goals, pending } = await readGoalsPage(invited.id);

    expect(pending).toMatchObject([{ goalId: den.id }]);
    expect(goals.map(({ name }) => name)).toStrictEqual(names);
  });
});

describe("a goal's suggestion", () => {
  test("is there only while the goal is active and has something to do", async () => {
    const user = await testUser();
    const garden = await testData(user).goal("Garden");
    await testData(user).goal("Empty");

    await expect(readGoalsPage(user.id)).resolves.toMatchObject({ suggestions: [] });
    await expect(
      doesWriteExpireRead(
        () => readGoalsPage(user.id),
        () => testData(user).task(garden, "Water the fern"),
      ),
    ).resolves.toBe(true);
    await expect(suggestionFor(user)).resolves.toMatchObject({
      goal: { id: garden.id },
      task: { text: "Water the fern", checkedOff: false },
    });

    await changeGoalStatus(user.id, garden.id, "postponed");

    await expect(readGoalsPage(user.id)).resolves.toMatchObject({ suggestions: [] });
  });

  test.for<{
    readonly kind: InboxItem["kind"];
    readonly add: (user: User, goal: Goal, name: string) => Promise<unknown>;
    readonly work: (user: User, item: InboxItem) => Promise<unknown>;
  }>([
    {
      kind: "task",
      add: (user, goal, name) => testData(user).task(goal, name),
      work: (user, item) => check(user, item, true),
    },
    {
      kind: "habit",
      add: (user, goal, name) => testData(user).task(goal, name, "daily"),
      work: (user, item) => {
        requireTestCondition(item.kind === "habit", "The suggestion is a habit");
        const { number } = taskIdentity(item.habit);
        return markHabitDay(user.id, item.goal.id, { number, date: item.today, done: true });
      },
    },
    {
      kind: "essay",
      add: (user, goal, name) => testEssay(user.id, goal.id, name, EVERY_DAY),
      work: (user, item) => {
        requireTestCondition(item.kind === "essay", "The suggestion is an essay");
        return saveParagraph(
          user.id,
          { goalId: item.goal.id, essayId: item.id },
          { place: { kind: "end" }, text: "Levees held" },
        );
      },
    },
  ])("stays the same all day, also once its $kind is done", async ({ kind, add, work }) => {
    const user = await testUser();
    const goal = await testData(user).goal("Garden");
    await add(user, goal, "First");
    await add(user, goal, "Second");
    await add(user, goal, "Third");
    const before = await suggestionFor(user);
    expect(before.kind).toBe(kind);

    await work(user, before);

    const after = await suggestionFor(user);
    expect(after.id).toBe(before.id);
  });

  test("shows a task as done until someone takes the check-off back", async () => {
    const user = await testUser();
    const goal = await testData(user).goal("Garden");
    await testData(user).task(goal, "Water the fern");
    await testData(user).task(goal, "Buy a pot");
    const { id } = await suggestionFor(user);

    for (const checkedOff of [true, false]) {
      await check(user, await suggestionFor(user), checkedOff);

      await expect(suggestionFor(user)).resolves.toMatchObject({ id, task: { checkedOff } });
    }
  });

  test("is never something that someone snoozed", async () => {
    const user = await testUser();
    const goal = await testData(user).goal("Garden");
    const { id } = await testData(user).task(goal, "Water the fern");
    await changeSnoozes(user.id, { kind: "snooze", goalId: goal.id, id, snoozed: true });

    await expect(readGoalsPage(user.id)).resolves.toMatchObject({ suggestions: [] });
  });

  // It's never the same date in these two places.
  test.for(["Pacific/Kiritimati", "Pacific/Pago_Pago"])(
    "is for the person's own date in %s",
    async (timeZone) => {
      const user = await testUser();
      const goal = await testData(user).goal("Garden");
      await testData(user).task(goal, "Water the fern");
      await saveTimeZone(user.id, timeZone);

      await expect(suggestionFor(user)).resolves.toMatchObject({
        today: localDate(new Date(), timeZone),
      });
    },
  );
});
