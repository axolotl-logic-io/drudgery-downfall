import { eq } from "drizzle-orm";
import { afterEach, describe, expect, test, vi } from "vitest";
import { readGoalEntries } from "#tests/runners/vitest/server/shared/goal-list-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { addInvitee, addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { pinGoal } from "@/server/features/goals/goal-pin-writes.ts";
import { readGoalsPage } from "@/server/features/goals/goals-page-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";

const SEARCHES = [
  { query: "", shown: 4 },
  { query: "fern", shown: 12 },
] as const;

async function pinnedGoal(owner: User, name: string): Promise<void> {
  const goal = await testData(owner).goal(name);
  await testData(owner).task(goal, "Water the fern", "daily");
  const { tallies } = await startingPassages(owner.id, goal.id);
  await writePassageContents(owner.id, goal.id, tallies.id, { kind: "add", text: "Ferns seen" });
  await testEssay(owner.id, goal.id, "Fern essay");
  await pinGoal(owner.id, goal.id, true);
}

afterEach(() => {
  vi.useRealTimers();
});

describe("the Goals page", () => {
  test.for([
    { timeZone: "America/New_York", activity: "yesterday" },
    { timeZone: "UTC", activity: t("goalsPage.today") },
  ])("says $activity for the user's own date in $timeZone", async ({ timeZone, activity }) => {
    const user = await testUser();
    const { id } = await testData(user).goal("Fox den");
    await getDb().update(users).set({ timeZone }).where(eq(users.id, user.id));
    await getDb()
      .update(goals)
      .set({ createdAt: new Date("2026-06-10T03:30:00Z") })
      .where(eq(goals.id, id));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-10T04:30:00Z"));

    const { browsing } = await readGoalsPage(user.id, "");

    expect(browsing?.entries).toMatchObject([{ activity }]);
  });

  test.for(SEARCHES)(
    'shows the pinned goals, or what "$query" finds in them, with an invitation',
    async ({ query, shown }) => {
      const user = await testUser();
      const inviter = await testUser();
      const den = await testData(inviter).goal("Fox den");
      await addInvitee(inviter, den.id, user);
      await Promise.all(
        ["First", "Second", "Third", "Fourth"].map((name) => pinnedGoal(user, name)),
      );

      const { browsing, found, pending } = await readGoalsPage(user.id, query);

      expect(browsing?.folios.length ?? found?.passages.length).toBe(shown);
      expect(pending).toMatchObject([{ goalId: den.id }]);
    },
  );

  test.for(SEARCHES)(
    'shows an invitation for the search "$query" to someone with no goals',
    async ({ query }) => {
      const [inviter, invited] = [await testUser(), await testUser()];
      const den = await testData(inviter).goal("Fern den");
      await addInvitee(inviter, den.id, invited);

      const page = await readGoalsPage(invited.id, query);

      expect(page.pending).toMatchObject([{ goalId: den.id }]);
      expect(page.browsing?.entries ?? page.found?.goals).toStrictEqual([]);
    },
  );
});

describe("a search longer than any name or task", () => {
  test("finds nothing without searching, and still shows an invitation", async () => {
    const [inviter, user] = [await testUser(), await testUser()];
    const den = await testData(inviter).goal("Fern den");
    await addInvitee(inviter, den.id, user);

    const long = "fern".repeat(TASK_LINE_MAX);

    await expect(readGoalsPage(user.id, long)).resolves.toMatchObject({
      pending: [{ goalId: den.id }],
      browsing: undefined,
      found: { goals: [], passages: [] },
    });
    const browse = await statementsOf(() => readGoalsPage(user.id, ""));
    const search = await statementsOf(() => readGoalsPage(user.id, long));

    expect(search).toStrictEqual(browse);
  });
});

describe("the goals a user can open", () => {
  test("counts habits in the goals open to the reader", async () => {
    const owner = await testUser();
    const member = await testUser();
    const data = testData(owner);
    const shared = await data.goal("Garden");
    await data.goal("Private notes");
    await addMember(owner, shared.id, member);
    await data.task(shared, "Water the fern", "daily");
    await data.task(shared, "Buy a pot");
    function read(): ReturnType<typeof readGoalEntries> {
      return readGoalEntries(member.id);
    }

    await expect(read()).resolves.toMatchObject([
      { goal: { id: shared.id }, habitCount: 1, openTasks: 1 },
    ]);
    await expect(
      doesWriteExpireRead(read, () => data.task(shared, "Feed the fern", "daily")),
    ).resolves.toBe(true);
    await expect(read()).resolves.toMatchObject([{ habitCount: 2 }]);
  });

  test("lists each goal with its open tasks, newest activity first", async () => {
    const user = await testUser();
    const older = await testData(user).goal("Older");
    const newer = await testData(user).goal("Newer");
    const done = await testData(user).task(older, "Prune");
    await testData(user).task(older, "Plant");
    const { tasks } = await startingPassages(user.id, older.id);
    await writePassageContents(user.id, older.id, tasks.id, {
      kind: "check",
      id: done.id,
      checkedOff: true,
    });

    const entries = await readGoalEntries(user.id);

    expect(
      entries.map(({ goal, openTasks }) => ({
        id: goal.id,
        openTasks,
      })),
    ).toStrictEqual([
      { id: older.id, openTasks: 1 },
      { id: newer.id, openTasks: 0 },
    ]);
  });
});
