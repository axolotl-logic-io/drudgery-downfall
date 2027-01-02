import { and, eq, inArray } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { lockAccount, writeWhileHeld } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { startTimer, stopTimer } from "#tests/runners/vitest/server/shared/timer-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { giveLure } from "#tests/shared/test-database/stored-lure-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  startCurrentTimerAction,
  stopCurrentTimerAction,
} from "@/actions/features/timer/current-timer-actions.ts";
import { GET as readSharedTimer } from "@/app/api/timer/[account]/route.ts";
import { GET as readOwnTimer } from "@/app/api/timer/route.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { SkirmishCode, SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { TimerDurations, TimerSchedule } from "@/domain/features/timer/schedule.ts";
import {
  changeSkirmish,
  joinSkirmish,
  startSkirmish,
} from "@/server/features/skirmishes/skirmish-writes.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";
import { readFightTimer } from "@/server/features/timer/fight-timer-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { IDLE_ROUNDS } from "@/shared/constants/skirmishes.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";
import { activeTimer } from "@/shared/features/timer/sprints.ts";

const OWN = { workMinutes: 25, breakMinutes: 5 };
const FIGHT = { workMinutes: 50, breakMinutes: 10 };
const MINUTES_UNDER_WAY = 20;

interface StartedFight {
  readonly id: SkirmishId;
  readonly code: SkirmishCode;
  readonly schedule: TimerSchedule;
}

/** Moves the start of a fight, and when each of its fighters joined. */
async function moveStart(id: SkirmishId, startedAt: Date): Promise<void> {
  await getDb().update(skirmishes).set({ startedAt }).where(eq(skirmishes.id, id));
  const fighters = await getDb()
    .update(skirmishFighters)
    .set({ joinedAt: startedAt })
    .where(eq(skirmishFighters.skirmishId, id))
    .returning({ id: skirmishFighters.userId });
  await getDb()
    .update(users)
    .set({ healthSince: startedAt })
    .where(
      inArray(
        users.id,
        fighters.map((fighter) => fighter.id),
      ),
    );
}

/** Starts a fight with the Gnome, then moves its start back, so that its first round is under way. */
async function fightUnderWay(
  host: User,
  timer: TimerDurations | undefined = FIGHT,
): Promise<StartedFight> {
  const data = testData(host);
  await data.task(await data.goal(), "Stretch");
  await giveLure(host.id, GNOME.id);
  const started = await startSkirmish(host.id, { monster: GNOME.id, timer });
  requireTestCondition(started.kind === "saved", "The fight did not start");
  const [fight] = await getDb()
    .select({ id: skirmishes.id })
    .from(skirmishes)
    .where(eq(skirmishes.code, started.code));
  requireTestCondition(fight !== undefined, "The fight was not stored");
  const { id } = fight;
  const startedAt = new Date(Date.now() - MINUTES_UNDER_WAY * MS_PER_MINUTE);
  await moveStart(id, startedAt);
  return { id, code: started.code, schedule: { ...FIGHT, startMs: startedAt.getTime() } };
}

async function runningSchedule({ id }: User): Promise<TimerSchedule | undefined> {
  return activeTimer((await readCurrentTimer(id)).history);
}

async function stopRunningTimer({ id }: User): Promise<void> {
  await stopTimer(id, (await readCurrentTimer(id)).revision);
}

describe("the timer of someone who starts a live fight", () => {
  test("becomes the fight's, after the one that ran before", async () => {
    const host = await testUser();
    const data = testData(host);
    await data.task(await data.goal(), "Stretch");
    const ownStartMs = Date.now() - MINUTES_UNDER_WAY * MS_PER_MINUTE;
    await startTimer(host.id, OWN, () => ownStartMs);

    await giveLure(host.id, GNOME.id);
    const started = await startSkirmish(host.id, { monster: GNOME.id, timer: FIGHT });

    requireTestCondition(started.kind === "saved", "The fight did not start");
    const [fight] = await getDb()
      .select({ startedAt: skirmishes.startedAt })
      .from(skirmishes)
      .where(eq(skirmishes.code, started.code));
    const startMs = fight?.startedAt.getTime();

    await expect(readCurrentTimer(host.id)).resolves.toStrictEqual({
      revision: 2,
      history: [
        { schedule: { ...OWN, startMs: ownStartMs }, fromMs: ownStartMs, untilMs: startMs },
        { schedule: { ...FIGHT, startMs }, fromMs: startMs },
      ],
    });
  });
});

describe("the timer of someone who joins a live fight", () => {
  test("becomes the fight's from its start, and counts for them from when they joined", async () => {
    const [host, guest] = await Promise.all([testUser(), testUser()]);
    const { code, schedule } = await fightUnderWay(host);
    await startTimer(guest.id, OWN);

    await expect(
      doesWriteExpireRead(
        () => readCurrentTimer(guest.id),
        () => joinSkirmish(guest.id, code),
      ),
    ).resolves.toBe(true);

    const { history } = await readCurrentTimer(guest.id);
    const [own, fight] = history;

    expect(own?.schedule).toMatchObject(OWN);
    expect(fight).toStrictEqual({ schedule, fromMs: own?.untilMs });
    expect(fight?.fromMs).toBeGreaterThan(schedule.startMs);
  });

  test("becomes the fight's when they start another timer at the same time", async () => {
    const [host, guest] = await Promise.all([testUser(), testUser()]);
    const { code, schedule } = await fightUnderWay(host);
    const startMs = Date.now() - MS_PER_MINUTE;
    const { history } = await startTimer(guest.id, OWN, () => startMs);

    const [joined] = await writeWhileHeld(
      async (tx, startWrites) => {
        await tx
          .update(accountTimers)
          .set({ revision: 2, history })
          .where(eq(accountTimers.userId, guest.id));
        await startWrites();
      },
      () => joinSkirmish(guest.id, code),
    );

    expect(joined).toStrictEqual({ status: "fulfilled", value: { kind: "saved" } });
    await expect(readCurrentTimer(guest.id)).resolves.toMatchObject({ revision: 3 });
    await expect(runningSchedule(guest)).resolves.toStrictEqual(schedule);
  });

  test("stays as it was when they can't join", async () => {
    const [host, guest] = await Promise.all([testUser(), testUser()]);
    const { id, code } = await fightUnderWay(host);
    await changeSkirmish(host.id, { kind: "close", skirmish: id });
    const own = await startTimer(guest.id, OWN);

    await expect(joinSkirmish(guest.id, code)).resolves.toStrictEqual({ kind: "closed" });
    await expect(readCurrentTimer(guest.id)).resolves.toStrictEqual(own);
  });
});

describe("the timer of someone who flees a live fight", () => {
  test.each(["host", "guest"] as const)(
    "keeps running, and becomes the fight's again when the %s undoes it",
    async (role) => {
      const [host, guest] = await Promise.all([testUser(), testUser()]);
      const { id, code, schedule } = await fightUnderWay(host);
      const fighter = { host, guest }[role];
      if (role === "guest") {
        await joinSkirmish(guest.id, code);
      }
      const before = await readCurrentTimer(fighter.id);

      await changeSkirmish(fighter.id, { kind: "flee", skirmish: id });

      await expect(readCurrentTimer(fighter.id)).resolves.toStrictEqual(before);

      await stopRunningTimer(fighter);

      await expect(
        changeSkirmish(fighter.id, { kind: "undo-flee", skirmish: id }),
      ).resolves.toStrictEqual({ kind: "saved" });
      await expect(runningSchedule(fighter)).resolves.toStrictEqual(schedule);
    },
  );
});

const FOLLOWS_FIGHT = { kind: "problem", text: t("timer.followsFight") };

/** Tries to start a timer and then to stop it, as an old tab can. */
async function timerChanges(user: User): Promise<readonly unknown[]> {
  await signIn(user);
  const started = await startCurrentTimerAction({ account: user.id, durations: OWN });
  const { revision } = await readCurrentTimer(user.id);
  return [started, await stopCurrentTimerAction({ account: user.id, revision })];
}

const SAVED_CHANGES = [
  expect.objectContaining({ kind: "saved" }),
  expect.objectContaining({ kind: "saved" }),
];

const ENDINGS: readonly {
  readonly how: string;
  readonly end: (host: User, guest: User, fight: StartedFight) => Promise<unknown>;
}[] = [
  {
    how: "someone else wins it",
    end: async (host, _guest, { id }) => {
      const gainedAt = new Date();
      await getDb()
        .insert(events)
        .values(
          Array.from({ length: GNOME.hitPoints }, (): typeof events.$inferInsert => ({
            userId: host.id,
            event: "checking-off",
            source: crypto.randomUUID(),
            gainedAt,
            recordedAt: gainedAt,
            checkOffCadence: "daily",
            skirmishId: id,
          })),
        );
    },
  },
  {
    how: "nobody hurts the monster for some rounds",
    end: (_host, _guest, { id }) =>
      moveStart(
        id,
        new Date(
          Date.now() - (IDLE_ROUNDS + 2) * (FIGHT.workMinutes + FIGHT.breakMinutes) * MS_PER_MINUTE,
        ),
      ),
  },
  {
    how: "its host flees",
    end: (host, _guest, { id }) => changeSkirmish(host.id, { kind: "flee", skirmish: id }),
  },
  {
    how: "they flee",
    end: (_host, guest, { id }) => changeSkirmish(guest.id, { kind: "flee", skirmish: id }),
  },
  {
    how: "its host removes them",
    end: async (host, guest, { id }) => {
      const [fighter] = await getDb()
        .select({ id: skirmishFighters.id })
        .from(skirmishFighters)
        .where(and(eq(skirmishFighters.skirmishId, id), eq(skirmishFighters.userId, guest.id)));
      requireTestCondition(fighter !== undefined, "The guest was not in the fight");
      await changeSkirmish(host.id, { kind: "remove", fighter: fighter.id });
    },
  },
];

describe("someone in a live fight", () => {
  test.each(["host", "guest"] as const)("can't start or stop a timer as its %s", async (role) => {
    const [host, guest] = await Promise.all([testUser(), testUser()]);
    const { code, schedule } = await fightUnderWay(host);
    await joinSkirmish(guest.id, code);
    const fighter = { host, guest }[role];
    const before = await readCurrentTimer(fighter.id);

    await expect(timerChanges(fighter)).resolves.toMatchObject([FOLLOWS_FIGHT, FOLLOWS_FIGHT]);
    await expect(readCurrentTimer(fighter.id)).resolves.toStrictEqual(before);
    await expect(readFightTimer(fighter.id)).resolves.toMatchObject({ schedule });
  });

  test("can't start a timer that waits while they join", async () => {
    const [host, guest] = await Promise.all([testUser(), testUser()]);
    const { code, schedule } = await fightUnderWay(host);
    await startTimer(guest.id, OWN);

    const results = await writeWhileHeld(
      async (tx, startWrites) => {
        await lockAccount(tx, guest.id);
        await startWrites();
      },
      () => joinSkirmish(guest.id, code),
      () => startCurrentTimer(guest.id, OWN),
    );

    expect(results).toStrictEqual([
      { status: "fulfilled", value: { kind: "saved" } },
      { status: "fulfilled", value: { kind: "in-fight" } },
    ]);
    await expect(runningSchedule(guest)).resolves.toStrictEqual(schedule);
  });

  test.each(ENDINGS)("can start and stop a timer after $how", async ({ end }) => {
    const [host, guest] = await Promise.all([testUser(), testUser()]);
    const fight = await fightUnderWay(host);
    await joinSkirmish(guest.id, fight.code);

    await end(host, guest, fight);

    await expect(readFightTimer(guest.id)).resolves.toMatchObject({ schedule: null });
    await expect(timerChanges(guest)).resolves.toStrictEqual(SAVED_CHANGES);
  });

  test("can't start or stop a timer again after they undo a flee", async () => {
    const host = await testUser();
    const { id } = await fightUnderWay(host);
    await changeSkirmish(host.id, { kind: "flee", skirmish: id });
    await changeSkirmish(host.id, { kind: "undo-flee", skirmish: id });

    await expect(timerChanges(host)).resolves.toMatchObject([FOLLOWS_FIGHT, FOLLOWS_FIGHT]);
  });
});

test("someone in a correspondence fight can start and stop a timer", async () => {
  const host = await testUser();
  const data = testData(host);
  await data.task(await data.goal(), "Stretch");
  await startedFight(host.id, GNOME.id);

  await expect(readFightTimer(host.id)).resolves.toMatchObject({ schedule: null });
  await expect(timerChanges(host)).resolves.toStrictEqual(SAVED_CHANGES);
});

test("only the account's own timer address tells about a fight", async () => {
  const host = await testUser();
  const { schedule } = await fightUnderWay(host);
  await signIn(host);

  const own = await readOwnTimer();
  const shared = await readSharedTimer(new Request("http://localhost/api/timer/account"), {
    params: Promise.resolve({ account: host.id }),
  });

  await expect(own.json()).resolves.toMatchObject({ account: host.id, fight: { schedule } });
  await expect(shared.json()).resolves.toStrictEqual({
    revision: 1,
    schedule: expect.objectContaining(FIGHT),
  });
});

test("a correspondence fight leaves its fighters' timers as they were", async () => {
  const [host, guest] = await Promise.all([testUser(), testUser()]);
  const timers = await Promise.all([startTimer(host.id, OWN), startTimer(guest.id, OWN)]);
  const data = testData(host);
  await data.task(await data.goal(), "Stretch");
  await giveLure(host.id, GNOME.id);
  const started = await startSkirmish(host.id, { monster: GNOME.id, timer: undefined });
  requireTestCondition(started.kind === "saved", "The fight did not start");

  await expect(joinSkirmish(guest.id, started.code)).resolves.toStrictEqual({ kind: "saved" });
  await expect(
    Promise.all([readCurrentTimer(host.id), readCurrentTimer(guest.id)]),
  ).resolves.toStrictEqual(timers);
});
