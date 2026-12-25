import { eq } from "drizzle-orm";
import { afterEach, describe, expect, test, vi } from "vitest";
import { testEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { readGrimoireEntries } from "#tests/runners/vitest/server/shared/grimoire-list-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  addInvitee,
  addMember,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readPassages,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { TASK_LINE_MAX } from "@/constants/features/passages/passages.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { pinGrimoire } from "@/server/features/grimoires/grimoire-pin-writes.ts";
import { readGrimoiresPage } from "@/server/features/grimoires/grimoires-page-reads.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// Each search, with how many folios or found passages four of the grimoires
// below give.
const SEARCHES = [
  { query: "", shown: 4 },
  { query: "fern", shown: 12 },
] as const;

// A pinned grimoire with a task, a tally passage and an essay, all found by
// "fern".
async function pinnedGrimoire(owner: User, name: string): Promise<void> {
  const grimoire = await testData(owner).grimoire(name);
  await testData(owner).task(grimoire, "Water the fern", "daily");
  await savePassage(owner.id, grimoire.id, {
    name: "Fern counts",
    type: "tally",
  });
  await testEssay(owner.id, grimoire.id, "Fern essay");
  await pinGrimoire(owner.id, grimoire.id, true);
}

afterEach(() => {
  vi.useRealTimers();
});

describe("the Grimoires page", () => {
  // An hour apart: 23:30 and 00:30 in New York, and one date in UTC.
  test.for([
    { timeZone: "America/New_York", activity: "yesterday" },
    { timeZone: "UTC", activity: GRIMOIRES_PAGE_COPY.today },
  ])(
    "says $activity for the user's own date in $timeZone",
    async ({ timeZone, activity }) => {
      const user = await testUser();
      const { id } = await testData(user).grimoire("Fox den");
      await getDb()
        .update(users)
        .set({ timeZone })
        .where(eq(users.id, user.id));
      await getDb()
        .update(grimoires)
        .set({ createdAt: new Date("2026-06-10T03:30:00Z") })
        .where(eq(grimoires.id, id));
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-06-10T04:30:00Z"));

      const { browsing } = await readGrimoiresPage(user.id, "");

      expect(browsing?.entries).toMatchObject([{ activity }]);
    },
  );

  test.for(SEARCHES)(
    'shows the pinned grimoires, or what "$query" finds in them, with an invitation',
    async ({ query, shown }) => {
      const user = await testUser();
      const inviter = await testUser();
      const den = await testData(inviter).grimoire("Fox den");
      await addInvitee(inviter, den.id, user);
      await Promise.all(
        ["First", "Second", "Third", "Fourth"].map((name) =>
          pinnedGrimoire(user, name),
        ),
      );

      const { browsing, found, pending } = await readGrimoiresPage(
        user.id,
        query,
      );

      expect(browsing?.folios.length ?? found?.passages.length).toBe(shown);
      expect(pending).toMatchObject([{ grimoireId: den.id }]);
    },
  );

  test.for(SEARCHES)(
    'shows an invitation for the search "$query" to someone with no grimoires',
    async ({ query }) => {
      const [inviter, invited] = [await testUser(), await testUser()];
      const den = await testData(inviter).grimoire("Fern den");
      await addInvitee(inviter, den.id, invited);

      const page = await readGrimoiresPage(invited.id, query);

      expect(page.pending).toMatchObject([{ grimoireId: den.id }]);
      expect(page.browsing?.entries ?? page.found?.grimoires).toStrictEqual([]);
    },
  );
});

describe("a search longer than any name or task", () => {
  test("finds nothing without searching, and still shows an invitation", async () => {
    const [inviter, user] = [await testUser(), await testUser()];
    const den = await testData(inviter).grimoire("Fern den");
    await addInvitee(inviter, den.id, user);

    const long = "fern".repeat(TASK_LINE_MAX);

    await expect(readGrimoiresPage(user.id, long)).resolves.toMatchObject({
      pending: [{ grimoireId: den.id }],
      browsing: undefined,
      found: { grimoires: [], passages: [] },
    });
    const browse = await statementsOf(() => readGrimoiresPage(user.id, ""));
    const search = await statementsOf(() => readGrimoiresPage(user.id, long));

    expect(search).toStrictEqual(browse);
  });
});

describe("the grimoires a user can open", () => {
  test("counts passages in the grimoires open to the reader", async () => {
    const owner = await testUser();
    const member = await testUser();
    const data = testData(owner);
    const shared = await data.grimoire("Garden");
    await data.grimoire("Private notes");
    await addMember(owner, shared.id, member);
    function read(): ReturnType<typeof readGrimoireEntries> {
      return readGrimoireEntries(member.id);
    }
    const before = await read();
    const [entry] = before;
    requireTestCondition(
      entry !== undefined,
      "The member can read the shared grimoire",
    );

    expect(
      before.map(({ grimoire, passageCount }) => ({
        id: grimoire.id,
        passageCount,
      })),
    ).toStrictEqual([
      {
        id: shared.id,
        passageCount: (await readPassages(owner.id, shared.id)).length,
      },
    ]);
    await expect(
      doesWriteExpireRead(read, () =>
        savePassage(owner.id, shared.id, { name: "Planting", type: "task" }),
      ),
    ).resolves.toBe(true);
    expect(
      (await read()).map(({ passageCount }) => passageCount),
    ).toStrictEqual([entry.passageCount + 1]);
  });

  test("lists each grimoire with its open tasks, newest activity first", async () => {
    const user = await testUser();
    const older = await testData(user).grimoire("Older");
    const newer = await testData(user).grimoire("Newer");
    const done = await testData(user).task(older, "Prune");
    await testData(user).task(older, "Plant");
    const { tasks } = await startingPassages(user.id, older.id);
    await writePassageContents(user.id, older.id, tasks.id, {
      kind: "check",
      id: done.id,
      checkedOff: true,
    });

    const entries = await readGrimoireEntries(user.id);

    expect(
      entries.map(({ grimoire, openTasks }) => ({
        id: grimoire.id,
        openTasks,
      })),
    ).toStrictEqual([
      { id: older.id, openTasks: 1 },
      { id: newer.id, openTasks: 0 },
    ]);
  });
});
