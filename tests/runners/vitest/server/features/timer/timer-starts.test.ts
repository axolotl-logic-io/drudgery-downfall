// What starting a timer saves, and starts made at the same time.

import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  lockAccount,
  writeWhileHeld,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { startCurrentTimerAction } from "@/actions/features/timer/current-timer-actions.ts";
import { EMPTY_TIMER } from "@/constants/features/timer/timer.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const FIRST = { workMinutes: 25, breakMinutes: 5 };
const SECOND = { workMinutes: 50, breakMinutes: 10 };
const THIRD = { workMinutes: 15, breakMinutes: 3 };
const START_MS = Date.parse("2026-12-12T09:00:00Z");
const NEXT_MS = Date.parse("2026-12-12T09:12:00Z");
const LAST_MS = Date.parse("2026-12-12T09:20:00Z");

describe("the timer an account saved", () => {
  test("is empty when there is none or it can't be read", async () => {
    const { id } = await testUser();

    await expect(readCurrentTimer(id)).resolves.toStrictEqual(EMPTY_TIMER);

    await getDb()
      .insert(accountTimers)
      .values({ userId: id, revision: 4, history: { old: true } });

    await expect(readCurrentTimer(id)).resolves.toStrictEqual(EMPTY_TIMER);
  });
});

describe("starting a timer", () => {
  test("adds it to the history, unless it changes nothing", async () => {
    const { id } = await testUser();
    function start(
      durations: typeof FIRST,
      atMs: number,
    ): Promise<CurrentTimer | undefined> {
      return startCurrentTimer(id, durations, true, () => atMs);
    }

    await start(FIRST, START_MS);
    await start(SECOND, NEXT_MS);
    const third = await start(THIRD, LAST_MS);

    await expect(start(THIRD, LAST_MS)).resolves.toStrictEqual(third);
    expect(
      (await readCurrentTimer(id)).history.map(({ fromMs }) => fromMs),
    ).toStrictEqual([START_MS, NEXT_MS, LAST_MS]);
  });

  test("a start that another one overtakes starts from what it saved", async () => {
    const { id } = await testUser();
    await startCurrentTimer(id, FIRST, false, () => START_MS);
    const overtaking = {
      revision: 2,
      history: [
        {
          schedule: { ...FIRST, startMs: START_MS },
          fromMs: START_MS,
          untilMs: NEXT_MS,
        },
        { schedule: { ...SECOND, startMs: NEXT_MS }, fromMs: NEXT_MS },
      ],
    };

    const [settled] = await writeWhileHeld(
      async (tx, startWrites) => {
        await tx
          .update(accountTimers)
          .set(overtaking)
          .where(eq(accountTimers.userId, id));
        await startWrites();
      },
      () => startCurrentTimer(id, THIRD, false, () => LAST_MS),
    );

    const { history } = overtaking;
    const [first, second] = history;
    const saved = {
      revision: 3,
      history: [
        first,
        { ...second, untilMs: LAST_MS },
        { schedule: { ...THIRD, startMs: LAST_MS }, fromMs: LAST_MS },
      ],
    };

    expect(settled).toStrictEqual({ status: "fulfilled", value: saved });
    await expect(readCurrentTimer(id)).resolves.toStrictEqual(saved);
  });

  test("two first starts at once are both kept", async () => {
    const { id } = await testUser();

    await Promise.all([
      startCurrentTimer(id, FIRST, false, () => START_MS),
      startCurrentTimer(id, SECOND, false, () => NEXT_MS),
    ]);

    expect((await readCurrentTimer(id)).revision).toBe(2);
  });

  test("replaces a timer that can't be read", async () => {
    const { id } = await testUser();
    await getDb()
      .insert(accountTimers)
      .values({ userId: id, revision: 4, history: { old: true } });

    await startCurrentTimer(id, FIRST, false, () => START_MS);

    await expect(readCurrentTimer(id)).resolves.toStrictEqual({
      revision: 1,
      history: [
        { schedule: { ...FIRST, startMs: START_MS }, fromMs: START_MS },
      ],
    });
  });

  test("saves nothing for an account that is gone, or that goes meanwhile", async () => {
    const missing = sampleUserId();
    const { id } = await testUser();

    await expect(
      startCurrentTimer(missing, FIRST, false),
    ).resolves.toBeUndefined();

    const settled = await writeWhileHeld(
      async (tx, startWrites) => {
        await lockAccount(tx, id);
        await startWrites();
        await tx.delete(users).where(eq(users.id, id));
      },
      () => startCurrentTimer(id, FIRST, false),
    );

    expect(settled).toStrictEqual([{ status: "fulfilled", value: undefined }]);
  });

  test("answers the page with the saved timer, or with a problem for another account's page", async () => {
    const user = await testUser();
    const other = await testUser();
    await signIn(user);

    const answer = await startCurrentTimerAction({
      account: user.id,
      durations: FIRST,
      global: false,
    });

    expect(answer).toStrictEqual({
      kind: "saved",
      timer: await readCurrentTimer(user.id),
    });
    await expect(
      startCurrentTimerAction({
        account: other.id,
        durations: FIRST,
        global: false,
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: TIMER_COPY.startFailed,
    });
    await expect(readCurrentTimer(other.id)).resolves.toStrictEqual(
      EMPTY_TIMER,
    );
  });
});
