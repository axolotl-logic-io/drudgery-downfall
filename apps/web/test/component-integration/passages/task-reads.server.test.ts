// The reads of a list's items and of a quest's, against the test database:
// each is kept until the quest's next midnight, with items or without.
import { expect, test } from "vitest";
import type { User } from "@/domain/accounts/user.ts";
import { saveTimeZone } from "@/server/db/features/accounts/users-writes.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import {
  readGrimoireTasks,
  readTasksNow,
} from "@/server/db/features/passages/task-reads.ts";
import {
  addDays,
  localDate,
  startOfDate,
} from "@/shared/rules/streaks/streaks.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  noonZone,
  testDatabaseTime,
  zoneAt,
} from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { lifetimesOf } from "../test-database/read-cache-test-kit.ts";

const SECOND_MS = 1000;
// More than the seconds between the test's clock and the reads'.
const LATEST_READ_SECONDS = 60;
const EVENING = 18;

test("a list and a quest are kept until the owner's midnight, with items or without, and until the account changes for a stranger", async () => {
  const [owner, member, stranger] = [
    await testUser(),
    await testUser(),
    await testUser(),
  ];
  const now = await testDatabaseTime();
  const zone = noonZone(now);
  await saveTimeZone(owner.id, zone);
  // The member's own midnight comes about six hours before the owner's.
  await saveTimeZone(member.id, zoneAt(now, EVENING));
  const quest = await testData(owner).quest("Fox den");
  await addMember(owner, quest.id, member);
  const [list] = await readPassages(owner.id, quest.id);
  requireTestCondition(list !== undefined, "The quest has a list");
  const listId = list.id;
  const midnight = startOfDate(addDays(localDate(now, zone), 1), zone);
  const secondsLeft = Math.ceil(
    (midnight.getTime() - now.getTime()) / SECOND_MS,
  );

  // The seconds each read is kept for, if it ends.
  async function endsFor(user: User): Promise<(number | undefined)[]> {
    const lifetimes = await lifetimesOf(async () => {
      await readTasksNow(user.id, quest.id, listId);
      await readGrimoireTasks(user.id, quest.id);
    });
    return lifetimes.map((lifetime) => {
      requireTestCondition(typeof lifetime === "object", "It has seconds");
      return lifetime.expire;
    });
  }
  async function expectKeptToMidnight(): Promise<void> {
    const ends = await endsFor(member);

    expect(ends).toHaveLength(2);

    for (const end of ends) {
      expect(end).toBeLessThanOrEqual(secondsLeft);
      expect(end).toBeGreaterThan(secondsLeft - LATEST_READ_SECONDS);
    }
  }

  await expect(
    readTasksNow(member.id, quest.id, listId),
  ).resolves.toStrictEqual([]);
  await expect(readGrimoireTasks(member.id, quest.id)).resolves.toStrictEqual(
    new Map(),
  );
  await expectKeptToMidnight();

  const task = await testData(owner).task(quest, "Sweep");

  await expect(
    readTasksNow(member.id, quest.id, listId),
  ).resolves.toStrictEqual([task]);
  await expect(readGrimoireTasks(member.id, quest.id)).resolves.toStrictEqual(
    new Map([[listId, [task]]]),
  );
  await expectKeptToMidnight();

  await expect(endsFor(stranger)).resolves.toStrictEqual([
    undefined,
    undefined,
  ]);
});
