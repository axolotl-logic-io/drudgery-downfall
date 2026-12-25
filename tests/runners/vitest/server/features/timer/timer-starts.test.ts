// What starting and stopping a timer saves, and changes made at the same time.

import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { writeWhileHeld } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { matching } from "#tests/runners/vitest/shared/matchers.mts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  startCurrentTimerAction,
  stopCurrentTimerAction,
} from "@/actions/features/timer/current-timer-actions.ts";
import { EMPTY_TIMER } from "@/constants/features/timer/timer.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import {
  readCurrentTimer,
  readSharedTimer,
} from "@/server/features/timer/current-timer-reads.ts";
import {
  startCurrentTimer,
  stopCurrentTimer,
} from "@/server/features/timer/current-timer-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";

const FIRST = { workMinutes: 25, breakMinutes: 5 };
const SECOND = { workMinutes: 50, breakMinutes: 10 };
const THIRD = { workMinutes: 15, breakMinutes: 3 };
const START_MS = Date.parse("2026-12-12T09:00:00Z");
const NEXT_MS = Date.parse("2026-12-12T09:12:00Z");
const LAST_MS = Date.parse("2026-12-12T09:20:00Z");

describe("the timer an account saved", () => {
  test("is empty when there is none", async () => {
    const { id } = await testUser();

    await expect(readCurrentTimer(id)).resolves.toStrictEqual(EMPTY_TIMER);
  });

  test("is empty at its revision when it can't be read, and logs why", async () => {
    const { id } = await testUser();
    const errorLog = spyOnErrorLog();
    await getDb()
      .insert(accountTimers)
      .values({ userId: id, revision: 4, history: { old: true } });

    await expect(readCurrentTimer(id)).resolves.toStrictEqual({
      revision: 4,
      history: [],
    });
    expect(errorLog).toHaveBeenCalledExactlyOnceWith(
      matching.stringContaining("unreadable"),
      matching.stringContaining("history"),
    );
  });
});

describe("starting a timer", () => {
  test("adds it to the history, unless it changes nothing", async () => {
    const { id } = await testUser();
    function start(
      durations: typeof FIRST,
      atMs: number,
    ): Promise<CurrentTimer> {
      return startCurrentTimer(id, durations, () => atMs);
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
    await startCurrentTimer(id, FIRST, () => START_MS);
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
      () => startCurrentTimer(id, THIRD, () => LAST_MS),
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
      startCurrentTimer(id, FIRST, () => START_MS),
      startCurrentTimer(id, SECOND, () => NEXT_MS),
    ]);

    expect((await readCurrentTimer(id)).revision).toBe(2);
  });

  test("replaces a timer that can't be read", async () => {
    const { id } = await testUser();
    spyOnErrorLog();
    await getDb()
      .insert(accountTimers)
      .values({ userId: id, revision: 4, history: { old: true } });

    await startCurrentTimer(id, FIRST, () => START_MS);

    await expect(readCurrentTimer(id)).resolves.toStrictEqual({
      revision: 5,
      history: [
        { schedule: { ...FIRST, startMs: START_MS }, fromMs: START_MS },
      ],
    });
  });

  test("answers the page with the saved timer, or with a problem for another account's page", async () => {
    const user = await testUser();
    const other = await testUser();
    await signIn(user);

    const answer = await startCurrentTimerAction({
      account: user.id,
      durations: FIRST,
    });

    expect(answer).toStrictEqual({
      kind: "saved",
      timer: await readCurrentTimer(user.id),
    });
    await expect(
      startCurrentTimerAction({
        account: other.id,
        durations: FIRST,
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

describe("stopping a timer", () => {
  test("ends it in the history, shares no timer, and lets another start", async () => {
    const { id } = await testUser();
    const first = {
      schedule: { ...FIRST, startMs: START_MS },
      fromMs: START_MS,
      untilMs: NEXT_MS,
    };
    await startCurrentTimer(id, FIRST, () => START_MS);
    await expect(readSharedTimer(id)).resolves.toStrictEqual(first.schedule);

    const stopped = await stopCurrentTimer(id, 1, () => NEXT_MS);

    expect(stopped).toStrictEqual({ revision: 2, history: [first] });
    await expect(readCurrentTimer(id)).resolves.toStrictEqual(stopped);
    await expect(readSharedTimer(id)).resolves.toBeNull();

    await expect(
      startCurrentTimer(id, FIRST, () => LAST_MS),
    ).resolves.toStrictEqual({
      revision: 3,
      history: [
        first,
        { schedule: { ...FIRST, startMs: LAST_MS }, fromMs: LAST_MS },
      ],
    });
  });

  // Two servers' clocks can differ, and a user can stop a timer at once.
  test("keeps a history that can be read when the clock hasn't moved on", async () => {
    const { id } = await testUser();
    await startCurrentTimer(id, FIRST, () => NEXT_MS);
    await stopCurrentTimer(id, 1, () => START_MS);
    await expect(readCurrentTimer(id)).resolves.toStrictEqual({
      revision: 2,
      history: [],
    });

    const { revision } = await startCurrentTimer(id, FIRST, () => START_MS);
    await stopCurrentTimer(id, revision, () => LAST_MS);
    const restarted = await startCurrentTimer(id, SECOND, () => NEXT_MS);

    expect(restarted.history.map(({ fromMs }) => fromMs)).toStrictEqual([
      START_MS,
      LAST_MS,
    ]);
    await expect(readCurrentTimer(id)).resolves.toStrictEqual(restarted);
  });

  test("leaves a timer that another device started since", async () => {
    const { id } = await testUser();
    await startCurrentTimer(id, FIRST, () => START_MS);
    const second = await startCurrentTimer(id, SECOND, () => NEXT_MS);

    await expect(stopCurrentTimer(id, 1, () => LAST_MS)).resolves.toStrictEqual(
      second,
    );
    await expect(readCurrentTimer(id)).resolves.toStrictEqual(second);
  });

  test("leaves a timer that starts while the stop is being saved", async () => {
    const { id } = await testUser();
    await startCurrentTimer(id, FIRST, () => START_MS);
    const overtaking = {
      revision: 2,
      history: [{ schedule: { ...SECOND, startMs: NEXT_MS }, fromMs: NEXT_MS }],
    };

    const [settled] = await writeWhileHeld(
      async (tx, startWrites) => {
        await tx
          .update(accountTimers)
          .set(overtaking)
          .where(eq(accountTimers.userId, id));
        await startWrites();
      },
      () => stopCurrentTimer(id, 1, () => LAST_MS),
    );

    expect(settled).toStrictEqual({ status: "fulfilled", value: overtaking });
    await expect(readCurrentTimer(id)).resolves.toStrictEqual(overtaking);
  });

  test("answers the page with the stopped timer, or with a problem for another account's page", async () => {
    const user = await testUser();
    const other = await testUser();
    await signIn(user);
    await startCurrentTimer(user.id, FIRST, () => START_MS);
    const running = await startCurrentTimer(other.id, FIRST, () => START_MS);

    const answer = await stopCurrentTimerAction({
      account: user.id,
      revision: 1,
    });

    expect(answer).toStrictEqual({
      kind: "saved",
      timer: await readCurrentTimer(user.id),
    });
    await expect(readSharedTimer(user.id)).resolves.toBeNull();
    await expect(
      stopCurrentTimerAction({ account: other.id, revision: 1 }),
    ).resolves.toStrictEqual({ kind: "problem", text: TIMER_COPY.stopFailed });
    await expect(readCurrentTimer(other.id)).resolves.toStrictEqual(running);
  });
});
