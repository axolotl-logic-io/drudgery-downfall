import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  inTurn,
  lockGrimoire,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { expiredReads } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  addInvitee,
  addMember,
  addRemovedMember,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readGrimoireTallies } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { TALLY_DAYS } from "@/shared/constants/tallies.ts";
import { addDays } from "@/shared/local-date.ts";
import { increment, tallyOf, writing } from "./tally-test-kit.ts";

describe("tally passages", () => {
  test("adds to today's total on Increment and sums every day for the overall total", async () => {
    const { owner, grimoire, words } = await writing();
    const experience = await readExperience(owner.id);
    const read = await readGrimoireTallies(owner.id, grimoire.id);
    const today = read?.today ?? "";

    expect(read).toMatchObject({
      tallies: [{ id: words.id, text: "Words written", days: [], sum: "0" }],
    });

    await expect(
      increment(owner.id, grimoire.id, words.id, "500"),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(
      increment(owner.id, grimoire.id, words.id, "250.25"),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(
      writeTallyDay(owner.id, grimoire.id, {
        kind: "set",
        id: words.id,
        date: addDays(today, -2),
        total: "-0.5",
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    const tally = await tallyOf(owner, grimoire);

    expect(tally?.days).toStrictEqual([
      { date: addDays(today, -2), total: "-0.500000" },
      { date: today, total: "750.250000" },
    ]);
    expect(tally?.sum).toBe("749.750000");
    await expect(readExperience(owner.id)).resolves.toStrictEqual(experience);

    await writeTallyDay(owner.id, grimoire.id, {
      kind: "set",
      id: words.id,
      date: today,
      total: "123456789012.123456",
    });

    expect((await tallyOf(owner, grimoire))?.days.at(-1)?.total).toBe(
      "123456789012.123456",
    );
  });

  test("only the last seven days change, and a day's total stays below a trillion", async () => {
    const { owner, grimoire, words } = await writing();
    const today =
      (await readGrimoireTallies(owner.id, grimoire.id))?.today ?? "";
    function set(
      date: string,
      amount: string,
    ): ReturnType<typeof writeTallyDay> {
      return writeTallyDay(owner.id, grimoire.id, {
        kind: "set",
        id: words.id,
        date,
        total: amount,
      });
    }

    await expect(set(addDays(today, 1), "1")).resolves.toBe("out-of-range");
    await expect(set(addDays(today, -TALLY_DAYS), "1")).resolves.toBe(
      "out-of-range",
    );
    await expect(
      set(addDays(today, 1 - TALLY_DAYS), "1"),
    ).resolves.toMatchObject({ kind: "saved" });

    await expect(set(today, "999999999999")).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(increment(owner.id, grimoire.id, words.id, "1")).resolves.toBe(
      "too-large",
    );
    expect((await tallyOf(owner, grimoire))?.days.at(-1)?.total).toBe(
      "999999999999.000000",
    );
    await expect(
      increment(owner.id, grimoire.id, words.id, "-999999999999"),
    ).resolves.toMatchObject({ kind: "saved" });
    expect((await tallyOf(owner, grimoire))?.days.at(-1)?.total).toBe(
      "0.000000",
    );
  });

  test("a refused change expires the user's own reads when the page is out of date, and none when the total is too large", async () => {
    const { owner, grimoire, passage, words } = await writing();
    const member = await testUser();
    await addMember(owner, grimoire.id, member);
    const today =
      (await readGrimoireTallies(owner.id, grimoire.id))?.today ?? "";
    const set = { kind: "set", id: words.id, date: today, total: "1" } as const;
    function expiredBy(
      change: Parameters<typeof writeTallyDay>[2],
    ): Promise<boolean[]> {
      return expiredReads(
        () => writeTallyDay(owner.id, grimoire.id, change),
        () => readGrimoireTallies(owner.id, grimoire.id),
        () => readGrimoireTallies(member.id, grimoire.id),
      );
    }

    await expect(
      expiredBy({ ...set, date: addDays(today, 1) }),
    ).resolves.toStrictEqual([true, false]);
    await expect(
      expiredBy({ ...set, total: "999999999999" }),
    ).resolves.toStrictEqual([true, true]);
    await expect(
      expiredBy({ kind: "increment", id: words.id, amount: "1" }),
    ).resolves.toStrictEqual([false, false]);

    await writePassageContents(owner.id, grimoire.id, passage.id, {
      kind: "remove",
      id: words.id,
    });

    await expect(expiredBy(set)).resolves.toStrictEqual([true, false]);
  });

  test("the overall total counts days no longer shown, and each tally keeps its own totals", async () => {
    const { owner, grimoire, passage, words } = await writing();
    await writePassageContents(owner.id, grimoire.id, passage.id, {
      kind: "add",
      text: "Pages read",
    });
    const read = await readGrimoireTallies(owner.id, grimoire.id);
    const pages = read?.tallies.find(({ text }) => text === "Pages read");
    requireTestCondition(
      read !== undefined && pages !== undefined,
      "The second tally was not saved",
    );
    await increment(owner.id, grimoire.id, words.id, "3");
    await increment(owner.id, grimoire.id, pages.id, "4");

    await getDb()
      .update(tallyDays)
      .set({ localDate: addDays(read.today, -(TALLY_DAYS + 1)) })
      .where(eq(tallyDays.grimoireId, grimoire.id));
    const later = await readGrimoireTallies(owner.id, grimoire.id);

    expect(
      later?.tallies.map(({ id, days, sum }) => ({ id, days, sum })),
    ).toStrictEqual([
      { id: words.id, days: [], sum: "3.000000" },
      { id: pages.id, days: [], sum: "4.000000" },
    ]);
  });

  test("a removed tally restored by Undo has its counts again", async () => {
    const { owner, grimoire, passage, words } = await writing();
    await increment(owner.id, grimoire.id, words.id, "3");
    const removed = await writePassageContents(
      owner.id,
      grimoire.id,
      passage.id,
      {
        kind: "remove",
        id: words.id,
      },
    );
    requireTestCondition(removed.kind === "saved", "The tally was not removed");
    const { version } = removed;

    expect(
      (await readGrimoireTallies(owner.id, grimoire.id))?.tallies,
    ).toStrictEqual([]);
    await expect(increment(owner.id, grimoire.id, words.id, "1")).resolves.toBe(
      "missing",
    );

    await writePassageContents(owner.id, grimoire.id, passage.id, {
      kind: "undo",
      version,
    });

    expect((await tallyOf(owner, grimoire))?.sum).toBe("3.000000");
  });

  test("the grimoire's people share its tallies, and no one else can read or change them", async () => {
    const { owner, grimoire, words } = await writing();
    const [member, pending, removed, stranger] = await Promise.all([
      testUser(),
      testUser(),
      testUser(),
      testUser(),
    ]);
    await addMember(owner, grimoire.id, member);
    await addInvitee(owner, grimoire.id, pending);
    await addRemovedMember(owner, grimoire.id, removed);
    const today =
      (await readGrimoireTallies(owner.id, grimoire.id))?.today ?? "";

    await expect(
      increment(member.id, grimoire.id, words.id, "2"),
    ).resolves.toMatchObject({ kind: "saved" });
    expect((await tallyOf(member, grimoire))?.days).toStrictEqual([
      { date: today, total: "2.000000" },
    ]);

    const outsiders = [pending, removed, stranger];
    const tried = await Promise.all(
      outsiders.map(async ({ id }) => [
        await readGrimoireTallies(id, grimoire.id),
        await increment(id, grimoire.id, words.id, "1"),
        await writeTallyDay(id, grimoire.id, {
          kind: "set",
          id: words.id,
          date: today,
          total: "9",
        }),
      ]),
    );

    expect(tried).toStrictEqual(
      outsiders.map(() => [undefined, "missing", "missing"]),
    );
    expect((await tallyOf(owner, grimoire))?.sum).toBe("2.000000");
  });

  test("a tally's first total of the day is saved while another tally is added to its passage", async () => {
    const { owner, grimoire, passage, words } = await writing();

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, grimoire.id),
        () =>
          writePassageContents(owner.id, grimoire.id, passage.id, {
            kind: "add",
            text: "Books read",
          }),
        () => increment(owner.id, grimoire.id, words.id, "5"),
      ),
    ).resolves.toMatchObject([
      { value: { kind: "saved" } },
      { value: { kind: "saved" } },
    ]);
  });

  test("a tally can't be changed through another grimoire or passage kind", async () => {
    const { owner, words } = await writing();
    const other = await testData(owner).grimoire("Other");
    await savePassage(owner.id, other.id, { name: "Counts", type: "tally" });

    await expect(increment(owner.id, other.id, words.id, "1")).resolves.toBe(
      "missing",
    );

    const tasks = await readGrimoireTallies(owner.id, other.id);

    expect(tasks?.tallies).toStrictEqual([]);
  });
});
