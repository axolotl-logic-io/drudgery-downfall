// A shared timer link grants no access to the owner’s grimoire.
import { describe, expect, test } from "vitest";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";
import { timerPath } from "@/util/features/timer/timer-path.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";

describe("sharing a timer's schedule", () => {
  test("keeps timer sharing separate from grimoire access", async () => {
    const [owner, guest] = await Promise.all([testUser(), testUser()]);
    const grimoire = await testData(owner).grimoire("Thesis chapter 3");
    const schedule: TimerSchedule = {
      workMinutes: 50,
      breakMinutes: 10,
      startMs: 0,
    };
    const link = timerPath(schedule);

    expect(link).toBe(
      `/timer/${schedule.workMinutes}/${schedule.breakMinutes}/${schedule.startMs}`,
    );
    expect(link).not.toContain(grimoire.id);
    await expect(getGrimoire(guest.id, grimoire.id)).resolves.toBeUndefined();
  });
});

describe("an account's current timer", () => {
  test("a new schedule expires the account timer read and keeps the previous sprint interval", async () => {
    const [user, guest] = await Promise.all([testUser(), testUser()]);
    const first = { workMinutes: 25, breakMinutes: 5 };
    const second = { workMinutes: 50, breakMinutes: 10 };
    const startMs = Date.parse("2026-12-12T09:00:00Z");
    const nextMs = Date.parse("2026-12-12T09:12:00Z");
    await startCurrentTimer(user.id, first, false, () => startMs);

    await expect(
      doesWriteExpireRead(
        () => readCurrentTimer(user.id),
        () => startCurrentTimer(user.id, second, true, () => nextMs),
      ),
    ).resolves.toBe(true);
    await expect(readCurrentTimer(user.id)).resolves.toStrictEqual({
      revision: 2,
      history: [
        { schedule: { ...first, startMs }, fromMs: startMs, untilMs: nextMs },
        { schedule: { ...second, startMs: 0 }, fromMs: nextMs },
      ],
    });
    await expect(readCurrentTimer(guest.id)).resolves.toStrictEqual({
      revision: 0,
      history: [],
    });
  });

  test("a new schedule leaves the user's other reads kept, and a change to the account expires the timer", async () => {
    const user = await testUser();
    const durations = { workMinutes: 25, breakMinutes: 5 };

    await expect(
      doesWriteExpireRead(
        () => readActivityNow(user.id),
        () => startCurrentTimer(user.id, durations, false),
      ),
    ).resolves.toBe(false);
    await expect(
      doesWriteExpireRead(
        () => readCurrentTimer(user.id),
        () => saveTimeZone(user.id, "Asia/Tokyo"),
      ),
    ).resolves.toBe(true);
    expect((await readCurrentTimer(user.id)).history).toHaveLength(1);
  });
});
