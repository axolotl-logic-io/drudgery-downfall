import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { inTurn, lockGoal } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { expiredReads } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addInvitee, addMember, addRemovedMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readGoalTallies } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { TALLY_DAYS } from "@/shared/constants/tallies.ts";
import { EARLIEST_DAY } from "@/shared/constants/time.ts";
import { addDays } from "@/shared/local-date.ts";
import { increment, tallyOf, writing } from "./tally-test-kit.ts";

describe("tally passages", () => {
  test("adds to today's total on Increment and sums every day for the overall total", async () => {
    const { owner, goal, words } = await writing();
    const experience = await readExperience(owner.id);
    const read = await readGoalTallies(owner.id, goal.id);
    const today = read?.today ?? "";

    expect(read).toMatchObject({
      tallies: [{ id: words.id, text: "Words written", days: [], sum: "0" }],
    });

    await expect(increment(owner.id, goal.id, words.id, "500")).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(increment(owner.id, goal.id, words.id, "250.25")).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(
      writeTallyDay(owner.id, goal.id, {
        kind: "set",
        id: words.id,
        date: addDays(today, -2),
        total: "-0.5",
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    const tally = await tallyOf(owner, goal);

    expect(tally?.days).toStrictEqual([
      { date: addDays(today, -2), total: "-0.500000" },
      { date: today, total: "750.250000" },
    ]);
    expect(tally?.sum).toBe("749.750000");
    await expect(readExperience(owner.id)).resolves.toStrictEqual(experience);

    await writeTallyDay(owner.id, goal.id, {
      kind: "set",
      id: words.id,
      date: today,
      total: "123456789012.123456",
    });

    expect((await tallyOf(owner, goal))?.days.at(-1)?.total).toBe("123456789012.123456");
  });

  test("any day from the earliest to today can change, and a day's total stays below a trillion", async () => {
    const { owner, goal, words } = await writing();
    const today = (await readGoalTallies(owner.id, goal.id))?.today ?? "";
    function set(date: string, amount: string): ReturnType<typeof writeTallyDay> {
      return writeTallyDay(owner.id, goal.id, {
        kind: "set",
        id: words.id,
        date,
        total: amount,
      });
    }

    await expect(set(addDays(today, 1), "1")).resolves.toStrictEqual({ kind: "out-of-range" });
    await expect(set(addDays(EARLIEST_DAY, -1), "1")).resolves.toStrictEqual({
      kind: "out-of-range",
    });
    await expect(set("0000-01-01", "1")).resolves.toStrictEqual({ kind: "out-of-range" });
    const old = addDays(today, -10 * TALLY_DAYS);
    for (const date of [EARLIEST_DAY, old]) {
      await expect(set(date, "1")).resolves.toStrictEqual({ kind: "saved", date });
    }

    await expect(set(today, "999999999999")).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(increment(owner.id, goal.id, words.id, "1")).resolves.toStrictEqual({
      kind: "too-large",
    });
    expect((await tallyOf(owner, goal))?.days.at(-1)?.total).toBe("999999999999.000000");
    await expect(increment(owner.id, goal.id, words.id, "-999999999999")).resolves.toMatchObject({
      kind: "saved",
    });
    expect((await tallyOf(owner, goal))?.days.at(-1)?.total).toBe("0.000000");
  });

  test("a refused change expires the user's own reads and no one else's", async () => {
    const { owner, goal, passage, words } = await writing();
    const member = await testUser();
    await addMember(owner, goal.id, member);
    const today = (await readGoalTallies(owner.id, goal.id))?.today ?? "";
    const set = { kind: "set", id: words.id, date: today, total: "1" } as const;
    function expiredBy(change: Parameters<typeof writeTallyDay>[2]): Promise<boolean[]> {
      return expiredReads(
        () => writeTallyDay(owner.id, goal.id, change),
        () => readGoalTallies(owner.id, goal.id),
        () => readGoalTallies(member.id, goal.id),
      );
    }

    await expect(expiredBy({ ...set, date: addDays(today, 1) })).resolves.toStrictEqual([
      true,
      false,
    ]);
    await expect(expiredBy({ ...set, total: "999999999999" })).resolves.toStrictEqual([true, true]);
    await expect(
      expiredBy({ kind: "increment", id: words.id, amount: "1" }),
    ).resolves.toStrictEqual([true, false]);

    await writePassageContents(owner.id, goal.id, passage.id, {
      kind: "remove",
      id: words.id,
    });

    await expect(expiredBy(set)).resolves.toStrictEqual([true, false]);
  });

  test("the overall total counts days no longer shown, and each tally keeps its own totals", async () => {
    const { owner, goal, passage, words } = await writing();
    await writePassageContents(owner.id, goal.id, passage.id, {
      kind: "add",
      text: "Pages read",
    });
    const read = await readGoalTallies(owner.id, goal.id);
    const pages = read?.tallies.find(({ text }) => text === "Pages read");
    requireTestCondition(
      read !== undefined && pages !== undefined,
      "The second tally was not saved",
    );
    await increment(owner.id, goal.id, words.id, "3");
    await increment(owner.id, goal.id, pages.id, "4");

    await getDb()
      .update(tallyDays)
      .set({ localDate: addDays(read.today, -(TALLY_DAYS + 1)) })
      .where(eq(tallyDays.goalId, goal.id));
    const later = await readGoalTallies(owner.id, goal.id);

    expect(later?.tallies.map(({ id, days, sum }) => ({ id, days, sum }))).toStrictEqual([
      { id: words.id, days: [], sum: "3.000000" },
      { id: pages.id, days: [], sum: "4.000000" },
    ]);
  });

  test("a removed tally restored by Undo has its counts again", async () => {
    const { owner, goal, passage, words } = await writing();
    await increment(owner.id, goal.id, words.id, "3");
    const removed = await writePassageContents(owner.id, goal.id, passage.id, {
      kind: "remove",
      id: words.id,
    });
    requireTestCondition(removed.kind === "saved", "The tally was not removed");
    const { version } = removed;

    expect((await readGoalTallies(owner.id, goal.id))?.tallies).toStrictEqual([]);
    await expect(increment(owner.id, goal.id, words.id, "1")).resolves.toStrictEqual({
      kind: "missing",
    });

    await writePassageContents(owner.id, goal.id, passage.id, {
      kind: "undo",
      version,
    });

    expect((await tallyOf(owner, goal))?.sum).toBe("3.000000");
  });

  test("the goal's people share its tallies, and no one else can read or change them", async () => {
    const { owner, goal, words } = await writing();
    const [member, pending, removed, stranger] = await Promise.all([
      testUser(),
      testUser(),
      testUser(),
      testUser(),
    ]);
    await addMember(owner, goal.id, member);
    await addInvitee(owner, goal.id, pending);
    await addRemovedMember(owner, goal.id, removed);
    const today = (await readGoalTallies(owner.id, goal.id))?.today ?? "";

    await expect(increment(member.id, goal.id, words.id, "2")).resolves.toMatchObject({
      kind: "saved",
    });
    expect((await tallyOf(member, goal))?.days).toStrictEqual([{ date: today, total: "2.000000" }]);

    const outsiders = [pending, removed, stranger];
    const tried = await Promise.all(
      outsiders.map(async ({ id }) => [
        await readGoalTallies(id, goal.id),
        await increment(id, goal.id, words.id, "1"),
        await writeTallyDay(id, goal.id, {
          kind: "set",
          id: words.id,
          date: today,
          total: "9",
        }),
      ]),
    );

    expect(tried).toStrictEqual(
      outsiders.map(() => [undefined, { kind: "missing" }, { kind: "missing" }]),
    );
    expect((await tallyOf(owner, goal))?.sum).toBe("2.000000");
  });

  test("a tally's first total of the day is saved while another tally is added to its passage", async () => {
    const { owner, goal, passage, words } = await writing();

    await expect(
      inTurn(
        (tx) => lockGoal(tx, goal.id),
        () =>
          writePassageContents(owner.id, goal.id, passage.id, {
            kind: "add",
            text: "Books read",
          }),
        () => increment(owner.id, goal.id, words.id, "5"),
      ),
    ).resolves.toMatchObject([{ value: { kind: "saved" } }, { value: { kind: "saved" } }]);
  });

  test("a tally can't be changed through another goal or as a task", async () => {
    const { owner, words } = await writing();
    const other = await testData(owner).goal("Other");

    await expect(increment(owner.id, other.id, words.id, "1")).resolves.toStrictEqual({
      kind: "missing",
    });

    const tasks = await readGoalTallies(owner.id, other.id);

    expect(tasks?.tallies).toStrictEqual([]);
  });
});
