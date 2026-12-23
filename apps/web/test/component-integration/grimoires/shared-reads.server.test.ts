// Kept reads of a shared grimoire against the test database
// (src/server/shared/db/read-cache.ts). A change one person makes expires what
// every other person it is open to has kept of it, so each sees it on their
// next render: a member's task in the owner's passages, the owner's rename in
// the member's Grimoires, a removal or invitation in the reader's own
// Grimoires, a name in the Members tab, and the owner's day in every member's
// counts.
// Reads that count today are kept no later than the next midnight.

import { sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { SECONDS_PER_DAY } from "@/constants/shared/time.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  saveTimeZone,
  saveUserName,
} from "@/server/features/accounts/user-writes.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { renameGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { secondsToMidnight } from "@/server/shared/db/grimoire-read-cache.ts";
import {
  listGrimoires,
  listPendingGrimoires,
  readGrimoireEntries,
} from "../../support/grimoires/grimoire-list-test-kit.ts";
import {
  addInvitee,
  sharedGrimoire,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import { readStreakGrimoires } from "../../support/test-database/home-reads-test-kit.ts";
import {
  listGrimoirePeople,
  readEssayTools,
  readGrimoireTallies,
  readTasksNow,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { testEssay } from "../essays/essay-test-kit.ts";
import {
  type CacheLifeProfile,
  doesWriteExpireRead,
  lifetimesOf,
} from "../test-database/read-cache-test-kit.ts";

const GRIMOIRES_OVER_TAG_LIMIT = 128;

// The Tasks passage of the grimoire, as user reads it.
async function tasksPassageOf(
  user: UserId,
  grimoire: Grimoire,
): Promise<PassageId> {
  return (await startingPassages(user, grimoire.id)).tasks.id;
}

// Whether the lifetime ends within a day, as one kept to midnight does.
function doesEndWithinDay(profile: CacheLifeProfile): boolean {
  if (typeof profile !== "object") {
    return false;
  }
  return profile.expire !== undefined && profile.expire <= SECONDS_PER_DAY;
}

describe("a shared grimoire's kept reads", () => {
  test("a member's task expires the owner's passages and Grimoires", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("Fox den");
    const passageId = await tasksPassageOf(member.id, grimoire);

    await expect(
      doesWriteExpireRead(
        () =>
          Promise.all([
            readTasksNow(owner.id, grimoire.id, passageId),
            readGrimoireEntries(owner.id),
          ]),
        () =>
          writePassageContents(member.id, grimoire.id, passageId, {
            kind: "add",
            text: "Sweep",
          }),
      ),
    ).resolves.toBe(true);
    expect(
      (await readTasksNow(owner.id, grimoire.id, passageId)).map(
        ({ text }) => text,
      ),
    ).toStrictEqual(["Sweep"]);
  });

  test("the owner's rename expires the member's grimoire and Grimoires", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("Fox den");

    await expect(
      doesWriteExpireRead(
        () =>
          Promise.all([
            getGrimoire(member.id, grimoire.id),
            listGrimoires(member.id),
          ]),
        () =>
          renameGrimoire(
            owner.id,
            grimoire.id,
            GRIMOIRE_NAME.parse("Owl roost"),
          ),
      ),
    ).resolves.toBe(true);
    expect((await getGrimoire(member.id, grimoire.id))?.name).toBe("Owl roost");
  });

  test("a removal expires the removed member's reads, which then find nothing", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("Fox den");
    const passageId = await tasksPassageOf(member.id, grimoire);

    await expect(
      doesWriteExpireRead(
        () =>
          Promise.all([
            getGrimoire(member.id, grimoire.id),
            listGrimoires(member.id),
            readTasksNow(member.id, grimoire.id, passageId),
          ]),
        () =>
          removeFromGrimoire(owner.id, {
            grimoireId: grimoire.id,
            person: member.id,
          }),
      ),
    ).resolves.toBe(true);
    await expect(getGrimoire(member.id, grimoire.id)).resolves.toBeUndefined();
    expect((await listGrimoires(member.id)).map(({ id }) => id)).not.toContain(
      grimoire.id,
    );
    await expect(
      readTasksNow(member.id, grimoire.id, passageId),
    ).resolves.toStrictEqual([]);
  });

  test("a removal expires Grimoires for a member with more grimoires than cache tags", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("Fox den");
    await Promise.all(
      Array.from({ length: GRIMOIRES_OVER_TAG_LIMIT }, () =>
        testData(member).grimoire(),
      ),
    );

    await expect(
      doesWriteExpireRead(
        () => listGrimoires(member.id),
        () =>
          renameGrimoire(
            owner.id,
            grimoire.id,
            GRIMOIRE_NAME.parse("Owl roost"),
          ),
      ),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(
        () => listGrimoires(member.id),
        () =>
          removeFromGrimoire(owner.id, {
            grimoireId: grimoire.id,
            person: member.id,
          }),
      ),
    ).resolves.toBe(true);
    expect((await listGrimoires(member.id)).map(({ id }) => id)).not.toContain(
      grimoire.id,
    );
  });

  test("an invitation expires the invitee's pending grimoires, and opens nothing else", async () => {
    const [owner, invitee] = [await testUser(), await testUser()];
    const grimoire = await testData(owner).grimoire("Fox den");

    await expect(
      doesWriteExpireRead(
        () => listPendingGrimoires(invitee.id),
        () => addInvitee(owner, grimoire.id, invitee),
      ),
    ).resolves.toBe(true);
    expect(
      (await listPendingGrimoires(invitee.id)).map(
        ({ grimoireId }) => grimoireId,
      ),
    ).toStrictEqual([grimoire.id]);
    await expect(getGrimoire(invitee.id, grimoire.id)).resolves.toBeUndefined();
    await expect(
      listGrimoirePeople(invitee.id, grimoire.id),
    ).resolves.toBeUndefined();
  });

  test("a member's new name expires the owner's Members tab", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("Fox den");

    await expect(
      doesWriteExpireRead(
        () => listGrimoirePeople(owner.id, grimoire.id),
        () => saveUserName(member.id, "Wren"),
      ),
    ).resolves.toBe(true);
    expect(
      (await listGrimoirePeople(owner.id, grimoire.id))?.members.map(
        ({ displayName }) => displayName,
      ),
    ).toStrictEqual(["Wren"]);
  });

  test("the owner's time zone expires the member's counts of today", async () => {
    const { owner, member } = await sharedGrimoire("Fox den");

    await expect(
      doesWriteExpireRead(
        () =>
          Promise.all([
            readGrimoireEntries(member.id),
            readStreakGrimoires(member.id),
          ]),
        () => saveTimeZone(owner.id, "Asia/Tokyo"),
      ),
    ).resolves.toBe(true);
  });

  test("taking back a check-off expires the experience of whoever gained it", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("Fox den");
    const task = await testData(owner).task(grimoire, "Sweep");
    const passageId = await tasksPassageOf(owner.id, grimoire);
    await writePassageContents(member.id, grimoire.id, passageId, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });

    await expect(
      doesWriteExpireRead(
        () => readExperience(member.id),
        () =>
          writePassageContents(owner.id, grimoire.id, passageId, {
            kind: "check",
            id: task.id,
            checkedOff: false,
          }),
      ),
    ).resolves.toBe(true);
    expect((await readExperience(member.id)).counts["checking-off"]).toBe(0);
  });

  test.for([
    // The clocks go forward, so the day is 23 hours long.
    ["2027-03-14T05:30:00Z", "22:30:00"],
    // The clocks go back, so the day is 25 hours long.
    ["2027-11-07T04:30:00Z", "24:30:00"],
    ["2027-06-01T04:30:00Z", "23:30:00"],
  ] as const)(
    "from %s, midnight in New York is %s away",
    async ([now, left]) => {
      const timeZone = sql`'America/New_York'`;
      const seconds = secondsToMidnight(
        databaseInstant(new Date(now)),
        timeZone,
      );
      const result = await getDb().execute(
        sql`select make_interval(secs => ${seconds})::text as "left"`,
      );

      expect(result.rows).toStrictEqual([{ left }]);
    },
  );

  test("reads that count today are kept no later than the next midnight", async () => {
    const { owner, member, grimoire } = await sharedGrimoire("Fox den");
    const essay = await testEssay(owner.id, grimoire.id, "Tracks");

    const reads = [
      (): Promise<unknown> => readGrimoireEntries(member.id),
      (): Promise<unknown> => readStreakGrimoires(member.id),
      (): Promise<unknown> => readGrimoireTallies(member.id, grimoire.id),
      (): Promise<unknown> => readEssayTools(member.id, essay),
    ];
    const lifetimes = await lifetimesOf(() =>
      Promise.all(reads.map((read) => read())),
    );

    expect(lifetimes).toHaveLength(reads.length);
    expect(lifetimes.every(doesEndWithinDay)).toBe(true);
  });
});
