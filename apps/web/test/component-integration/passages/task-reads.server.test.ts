// The reads of a passage's tasks and of a grimoire's, against the test
// database:
// each is kept until the grimoire's next midnight, with tasks or without.

import { expect, test } from "vitest";
import { MS_PER_SECOND, SECONDS_PER_MINUTE } from "@/constants/shared/time.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { addDays, localDate, startOfDate } from "@/util/shared/local-date.ts";
import { sharedGrimoire } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  noonZone,
  testDatabaseTime,
  zoneAt,
} from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  readGrimoireTasks,
  readTasksNow,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { lifetimesOf } from "../test-database/read-cache-test-kit.ts";

// More than the seconds between the test's clock and the reads'.
const LATEST_READ_SECONDS: number = SECONDS_PER_MINUTE;
const EVENING = 18;

test("a passage and a grimoire are kept until the owner's midnight, with tasks or without, and until the account changes for a stranger", async () => {
  const { owner, member, grimoire } = await sharedGrimoire("Fox den");
  const stranger = await testUser();
  const now = await testDatabaseTime();
  const zone = noonZone(now);
  await saveTimeZone(owner.id, zone);
  // The member's own midnight comes about six hours before the owner's.
  await saveTimeZone(member.id, zoneAt(now, EVENING));
  const { tasks } = await startingPassages(owner.id, grimoire.id);
  const passageId = tasks.id;
  const midnight = startOfDate(addDays(localDate(now, zone), 1), zone);
  const secondsLeft = Math.ceil(
    (midnight.getTime() - now.getTime()) / MS_PER_SECOND,
  );

  // The seconds each read is kept for, if it ends.
  async function endsFor(user: User): Promise<(number | undefined)[]> {
    const lifetimes = await lifetimesOf(async () => {
      await readTasksNow(user.id, grimoire.id, passageId);
      await readGrimoireTasks(user.id, grimoire.id);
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
    readTasksNow(member.id, grimoire.id, passageId),
  ).resolves.toStrictEqual([]);
  await expect(
    readGrimoireTasks(member.id, grimoire.id),
  ).resolves.toStrictEqual(new Map());
  await expectKeptToMidnight();

  const task = await testData(owner).task(grimoire, "Sweep");

  await expect(
    readTasksNow(member.id, grimoire.id, passageId),
  ).resolves.toStrictEqual([task]);
  await expect(
    readGrimoireTasks(member.id, grimoire.id),
  ).resolves.toStrictEqual(new Map([[passageId, [task]]]));
  await expectKeptToMidnight();

  await expect(endsFor(stranger)).resolves.toStrictEqual([
    undefined,
    undefined,
  ]);
});
