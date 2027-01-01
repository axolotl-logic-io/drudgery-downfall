import { describe, expect, test } from "vitest";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { saveTimeZone, saveUserName } from "@/server/features/accounts/user-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import {
  readCurrentTimer,
  readSharedTimer,
  readTimerOwnerName,
} from "@/server/features/timer/current-timer-reads.ts";
import {
  startCurrentTimer,
  stopCurrentTimer,
} from "@/server/features/timer/current-timer-writes.ts";

describe("an account's current timer", () => {
  test("a new schedule expires the account timer read and keeps the previous sprint interval", async () => {
    const [user, guest] = await Promise.all([testUser(), testUser()]);
    const first = { workMinutes: 25, breakMinutes: 5 };
    const second = { workMinutes: 50, breakMinutes: 10 };
    const startMs = Date.parse("2026-12-12T09:00:00Z");
    const nextMs = Date.parse("2026-12-12T09:12:00Z");
    await startCurrentTimer(user.id, first, () => startMs);

    await expect(
      doesWriteExpireRead(
        () => readCurrentTimer(user.id),
        () => startCurrentTimer(user.id, second, () => nextMs),
      ),
    ).resolves.toBe(true);
    await expect(readCurrentTimer(user.id)).resolves.toStrictEqual({
      revision: 2,
      history: [
        { schedule: { ...first, startMs }, fromMs: startMs, untilMs: nextMs },
        { schedule: { ...second, startMs: nextMs }, fromMs: nextMs },
      ],
    });
    await expect(readCurrentTimer(guest.id)).resolves.toStrictEqual({
      revision: 0,
      history: [],
    });
  });

  test("a stop expires the account timer read", async () => {
    const user = await testUser();
    await startCurrentTimer(user.id, { workMinutes: 25, breakMinutes: 5 });

    await expect(
      doesWriteExpireRead(
        () => readCurrentTimer(user.id),
        () => stopCurrentTimer(user.id, 1),
      ),
    ).resolves.toBe(true);
  });

  test("a new schedule leaves the user's other reads kept, and a change to the account expires the timer", async () => {
    const user = await testUser();
    const durations = { workMinutes: 25, breakMinutes: 5 };

    await expect(
      doesWriteExpireRead(
        () => readActivityNow(user.id),
        () => startCurrentTimer(user.id, durations),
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

describe("the name on a shared timer", () => {
  test("is the account's name, and a new name or timer expires the read", async () => {
    const user = await testUser();

    await expect(
      doesWriteExpireRead(
        () => readTimerOwnerName(user.id),
        () => saveUserName(user.id, "Stan"),
      ),
    ).resolves.toBe(true);
    await expect(readTimerOwnerName(user.id)).resolves.toBe("Stan");
    await expect(
      doesWriteExpireRead(
        () => readSharedTimer(user.id),
        () => startCurrentTimer(user.id, { workMinutes: 25, breakMinutes: 5 }),
      ),
    ).resolves.toBe(true);
  });

  test("an account without a name answers as an account that doesn't exist, never with its email address", async () => {
    const user = await testUser();

    await expect(readTimerOwnerName(user.id)).resolves.toBeUndefined();
    await expect(readTimerOwnerName(sampleUserId())).resolves.toBeUndefined();
    await expect(readSharedTimer(sampleUserId())).resolves.toStrictEqual({
      revision: 0,
      schedule: null,
    });
  });

  test("the public answer about a timer leaves the name out", async () => {
    const user = await testUser();
    await saveUserName(user.id, "Stan");

    await expect(readSharedTimer(user.id)).resolves.toStrictEqual({ revision: 0, schedule: null });
  });
});
