import { expect, test } from "vitest";
import { MS_PER_SECOND, SECONDS_PER_MINUTE } from "@/constants/shared/time.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { addDays, localDate, startOfDate } from "@/util/shared/local-date.ts";
import { requireTestCondition } from "../../../../../shared/condition-test-kit.ts";
import { sharedGrimoire } from "../../../../../shared/stored-members-test-kit.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import {
  readGrimoireTasks,
  readTasksNow,
  startingPassages,
} from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";
import { lifetimesOf } from "../../shared/read-cache-test-kit.ts";

// More than the seconds between the test's clock and the reads'.
const LATEST_READ_SECONDS: number = SECONDS_PER_MINUTE;
const SIX_HOURS_AHEAD = "Etc/GMT-6";

test("a passage and a grimoire are kept until the owner's midnight, with tasks or without, and until the account changes for a stranger", async () => {
  const { owner, member, grimoire } = await sharedGrimoire("Fox den");
  const stranger = await testUser();
  const now = new Date();
  // The member's own midnight comes six hours before the owner's.
  await saveTimeZone(member.id, SIX_HOURS_AHEAD);
  const { tasks } = await startingPassages(owner.id, grimoire.id);
  const passageId = tasks.id;
  const midnight = startOfDate(addDays(localDate(now, "UTC"), 1), "UTC");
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
