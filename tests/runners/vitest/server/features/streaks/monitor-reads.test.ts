import { describe, expect, test } from "vitest";
import {
  doesWriteExpireRead,
  lifetimesOf,
} from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { changeSnoozes } from "@/server/features/inbox/snooze-writes.ts";
import { readMonitor } from "@/server/features/streaks/monitor-reads.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { SECONDS_PER_DAY } from "@/shared/constants/time.ts";

describe("the read of the Monitor page", () => {
  test("has the same items as Home, and only of active goals", async () => {
    const user = await testUser();
    const goal = await testData(user).goal("Garden");
    const paused = await testData(user).goal("Attic");
    await testData(user).task(goal, "Water the fern", "daily");
    await testData(user).task(paused, "Sweep");
    await testEssay(user.id, goal.id, "Levees", EVERY_DAY);
    await changeGoalStatus(user.id, paused.id, "postponed");

    const { goals, tasks, parts, records } = await readHome(user.id);
    const monitor = await readMonitor(user.id);

    expect(monitor).toStrictEqual({ goals, tasks, parts, records });
    expect(monitor.goals).toMatchObject([{ id: goal.id }]);
    expect(monitor.tasks).toMatchObject([{ text: "Water the fern" }]);
    expect(monitor.parts).toMatchObject([{ name: "Levees" }]);
  });

  test("is empty for someone without goals", async () => {
    const { id } = await testUser();

    await expect(readMonitor(id)).resolves.toStrictEqual({
      goals: [],
      tasks: [],
      parts: [],
      records: [],
    });
  });

  test("expires with a goal's items and the user's time zone, but not with a snooze", async () => {
    const user = await testUser();
    const goal = await testData(user).goal("Garden");
    const { id } = await testData(user).task(goal, "Water the fern");
    function read(): ReturnType<typeof readMonitor> {
      return readMonitor(user.id);
    }

    await expect(
      doesWriteExpireRead(read, () => testData(user).task(goal, "Buy a pot")),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(read, () => saveTimeZone(user.id, "Asia/Tokyo")),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(read, () =>
        changeSnoozes(user.id, { kind: "snooze", goalId: goal.id, id, snoozed: true }),
      ),
    ).resolves.toBe(false);
  });

  test("is kept no later than the next midnight", async () => {
    const user = await testUser();
    await testData(user).goal("Garden");

    const [lifetime, ...others] = await lifetimesOf(() => readMonitor(user.id));

    expect(others).toStrictEqual([]);
    expect(lifetime).toStrictEqual(expect.objectContaining({ expire: expect.any(Number) }));
    expect(lifetime).toSatisfy(
      (profile: typeof lifetime) =>
        typeof profile === "object" &&
        profile.expire !== undefined &&
        profile.expire <= SECONDS_PER_DAY,
    );
  });
});
