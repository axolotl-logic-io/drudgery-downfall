import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import type { Morning } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import {
  MARKED,
  savedAction,
  signedOutCount,
  takeSavedActions,
  whileChangesFail,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { taskIdentity } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { morningTasks } from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import {
  startCurrentTimerAction,
  stopCurrentTimerAction,
} from "@/actions/features/timer/current-timer-actions.ts";
import type {
  ActionName,
  ActionReason,
} from "@/domain/features/analytics/usage-event.ts";
import { localDate } from "@/util/shared/local-date.ts";

interface Case {
  readonly does: string;
  readonly action: ActionName;
  readonly isPlaced?: true;
  readonly run: (morning: Morning) => Promise<unknown>;
}

interface Refusal extends Case {
  readonly reason: ActionReason;
}

const MISSING_NUMBER = 999_999;
const DURATIONS = { workMinutes: 25, breakMinutes: 5 };
const LONG_AGO = "2001-01-01";

function snooze(
  { grimoire, stretch }: Morning,
  isSnoozed: boolean,
  number = taskIdentity(stretch).number,
): Promise<unknown> {
  return changeSnoozesAction({
    kind: "snooze",
    grimoireId: grimoire.id,
    number,
    snoozed: isSnoozed,
  });
}

function mark(
  { grimoire, stretch }: Morning,
  date: string,
  number = taskIdentity(stretch).number,
): Promise<unknown> {
  return markTaskPeriodAction({
    grimoireId: grimoire.id,
    date,
    number,
    done: true,
  });
}

function today(): string {
  return localDate(new Date(), "UTC");
}

const CHANGES: readonly Case[] = [
  {
    does: "snoozing a task",
    action: "task.snooze",
    isPlaced: true,
    run: (morning) => snooze(morning, true),
  },
  {
    does: "ending every snooze",
    action: "task.end-snoozes",
    run: async (morning) => {
      await snooze(morning, true);
      await takeSavedActions(morning.owner);
      return await changeSnoozesAction({ kind: "unsnooze-all" });
    },
  },
  {
    does: "undoing a snooze",
    action: "task.undo-change",
    isPlaced: true,
    run: async (morning) => {
      await snooze(morning, true);
      await takeSavedActions(morning.owner);
      return await snooze(morning, false);
    },
  },
  {
    does: "starting a timer",
    action: "timer.start",
    run: ({ owner }) =>
      startCurrentTimerAction({ account: owner.id, durations: DURATIONS }),
  },
  {
    does: "stopping a timer",
    action: "timer.stop",
    run: async ({ owner }) => {
      await startCurrentTimerAction({
        account: owner.id,
        durations: DURATIONS,
      });
      await takeSavedActions(owner);
      return await stopCurrentTimerAction({ account: owner.id, revision: 1 });
    },
  },
];

const FAILURES: readonly Case[] = [
  {
    does: "snoozing a task",
    action: "task.snooze",
    isPlaced: true,
    run: (morning) => snooze(morning, true),
  },
  {
    does: "marking a day",
    action: "task.mark-period",
    isPlaced: true,
    run: (morning) => mark(morning, today()),
  },
  {
    does: "starting a timer",
    action: "timer.start",
    run: ({ owner }) =>
      startCurrentTimerAction({ account: owner.id, durations: DURATIONS }),
  },
];

const REFUSALS: readonly Refusal[] = [
  {
    does: "snoozing a missing task",
    action: "task.snooze",
    reason: "missing",
    isPlaced: true,
    run: (morning) => snooze(morning, true, MISSING_NUMBER),
  },
  {
    does: "a malformed snooze",
    action: "task.snooze",
    reason: "invalid-input",
    run: () => changeSnoozesAction({ kind: MARKED }),
  },
  {
    does: "marking a missing task",
    action: "task.mark-period",
    reason: "missing",
    isPlaced: true,
    run: (morning) => mark(morning, today(), MISSING_NUMBER),
  },
  {
    does: "marking a day before the table starts",
    action: "task.mark-period",
    reason: "out-of-range",
    isPlaced: true,
    run: (morning) => mark(morning, LONG_AGO),
  },
  {
    does: "a malformed mark",
    action: "task.mark-period",
    reason: "invalid-input",
    run: () => markTaskPeriodAction({ date: MARKED }),
  },
  {
    does: "a malformed start",
    action: "timer.start",
    reason: "invalid-input",
    run: () => startCurrentTimerAction({ account: MARKED }),
  },
  {
    does: "a malformed stop",
    action: "timer.stop",
    reason: "invalid-input",
    run: () => stopCurrentTimerAction({ account: MARKED }),
  },
  {
    does: "a malformed pin",
    action: "home.move-pin",
    reason: "invalid-input",
    run: () => changeHomePinAction({ kind: MARKED }),
  },
];

async function signedInMorning(): Promise<Morning> {
  const morning = await morningTasks();
  await signIn(morning.owner);
  return morning;
}

describe("task and timer actions on Home", () => {
  test.for(CHANGES)("$does is saved", async ({ action, isPlaced, run }) => {
    const morning = await signedInMorning();

    await expect(run(morning)).resolves.toMatchObject({ kind: "saved" });
    await expect(takeSavedActions(morning.owner)).resolves.toStrictEqual([
      savedAction(
        action,
        "saved",
        null,
        isPlaced ? { grimoireId: morning.grimoire.id } : {},
      ),
    ]);
  });

  test("marking a day saves the passage that changed", async () => {
    const morning = await signedInMorning();

    await expect(mark(morning, today())).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(takeSavedActions(morning.owner)).resolves.toStrictEqual([
      savedAction("task.mark-period", "saved", null, {
        grimoireId: morning.grimoire.id,
        passageId: morning.passageId,
      }),
    ]);
  });

  test.for(REFUSALS)(
    "$does saves $reason",
    async ({ action, reason, isPlaced, run }) => {
      const morning = await signedInMorning();

      await expect(run(morning)).resolves.toMatchObject({ kind: "problem" });
      await expect(takeSavedActions(morning.owner)).resolves.toStrictEqual([
        savedAction(
          action,
          "refused",
          reason,
          isPlaced ? { grimoireId: morning.grimoire.id } : {},
        ),
      ]);
    },
  );

  test.for(FAILURES)(
    "$does saves a failure when the change can't be saved",
    async ({ action, isPlaced, run }) => {
      const morning = await signedInMorning();
      spyOnErrorLog();
      await whileChangesFail(() =>
        expect(run(morning)).resolves.toMatchObject({ kind: "problem" }),
      );

      await expect(takeSavedActions(morning.owner)).resolves.toStrictEqual([
        savedAction(
          action,
          "failed",
          "database-unreachable",
          isPlaced ? { grimoireId: morning.grimoire.id } : {},
        ),
      ]);
    },
  );

  test("a timer for another account names only the person who asked", async () => {
    const [user, other] = await Promise.all([testUser(), testUser()]);
    await signIn(user);
    await startCurrentTimerAction({ account: other.id, durations: DURATIONS });
    await stopCurrentTimerAction({ account: other.id, revision: 1 });
    const saved = await takeSavedActions(user);

    expect(saved).toHaveLength(2);
    expect(saved).toStrictEqual(
      expect.arrayContaining([
        savedAction("timer.start", "refused", "other-account"),
        savedAction("timer.stop", "refused", "other-account"),
      ]),
    );
    await expect(takeSavedActions(other)).resolves.toStrictEqual([]);
  });

  test("signed-out use answers as before and only adds to a count", async () => {
    const { owner } = await signedInMorning();
    forgetSessionCookie();
    for (const { action, run } of [
      {
        action: "timer.start",
        run: () =>
          startCurrentTimerAction({ account: owner.id, durations: DURATIONS }),
      },
      { action: "task.snooze", run: () => changeSnoozesAction(MARKED) },
    ] as const) {
      // biome-ignore lint/performance/noAwaitInLoops: Each count follows the last request.
      const before = await signedOutCount(action, "refused");

      await expect(run()).resolves.toMatchObject({ kind: "problem" });
      await expect(signedOutCount(action, "refused")).resolves.toBeGreaterThan(
        before,
      );
    }

    await expect(takeSavedActions(owner)).resolves.toStrictEqual([]);
  });
});
