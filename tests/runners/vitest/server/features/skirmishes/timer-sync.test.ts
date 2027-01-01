import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writeWhileHeld } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { SkirmishCode, SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { TimerDurations, TimerSchedule } from "@/domain/features/timer/schedule.ts";
import {
  changeSkirmish,
  joinSkirmish,
  startSkirmish,
} from "@/server/features/skirmishes/skirmish-writes.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import {
  startCurrentTimer,
  stopCurrentTimer,
} from "@/server/features/timer/current-timer-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { accountTimers } from "@/server/shared/db/tables/account-timers.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import { users } from "@/server/shared/db/tables/users.ts";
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

/** Starts a fight with the Gnome, then moves its start back, so that its first round is under way. */
async function fightUnderWay(
  host: User,
  timer: TimerDurations | undefined = FIGHT,
): Promise<StartedFight> {
  const data = testData(host);
  await data.task(await data.goal(), "Stretch");
  const started = await startSkirmish(host.id, { monster: GNOME.id, timer });
  requireTestCondition(started.kind === "saved", "The fight did not start");
  const startedAt = new Date(Date.now() - MINUTES_UNDER_WAY * MS_PER_MINUTE);
  const [fight] = await getDb()
    .update(skirmishes)
    .set({ startedAt })
    .where(eq(skirmishes.code, started.code))
    .returning({ id: skirmishes.id });
  requireTestCondition(fight !== undefined, "The fight was not stored");
  const { id } = fight;
  await getDb().update(users).set({ healthSince: startedAt }).where(eq(users.id, host.id));
  await getDb()
    .update(skirmishFighters)
    .set({ joinedAt: startedAt })
    .where(eq(skirmishFighters.skirmishId, id));
  return { id, code: started.code, schedule: { ...FIGHT, startMs: startedAt.getTime() } };
}

async function runningSchedule({ id }: User): Promise<TimerSchedule | undefined> {
  return activeTimer((await readCurrentTimer(id)).history);
}

async function stopTimer({ id }: User): Promise<void> {
  await stopCurrentTimer(id, (await readCurrentTimer(id)).revision);
}

describe("the timer of someone who starts a live fight", () => {
  test("becomes the fight's, after the one that ran before", async () => {
    const host = await testUser();
    const data = testData(host);
    await data.task(await data.goal(), "Stretch");
    const ownStartMs = Date.now() - MINUTES_UNDER_WAY * MS_PER_MINUTE;
    await startCurrentTimer(host.id, OWN, () => ownStartMs);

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
    await startCurrentTimer(guest.id, OWN);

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
    const { history } = await startCurrentTimer(guest.id, OWN, () => startMs);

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
    const own = await startCurrentTimer(guest.id, OWN);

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

      await stopTimer(fighter);

      await expect(
        changeSkirmish(fighter.id, { kind: "undo-flee", skirmish: id }),
      ).resolves.toStrictEqual({ kind: "saved" });
      await expect(runningSchedule(fighter)).resolves.toStrictEqual(schedule);
    },
  );
});

test("a correspondence fight leaves its fighters' timers as they were", async () => {
  const [host, guest] = await Promise.all([testUser(), testUser()]);
  const timers = await Promise.all([
    startCurrentTimer(host.id, OWN),
    startCurrentTimer(guest.id, OWN),
  ]);
  const data = testData(host);
  await data.task(await data.goal(), "Stretch");
  const started = await startSkirmish(host.id, { monster: GNOME.id, timer: undefined });
  requireTestCondition(started.kind === "saved", "The fight did not start");

  await expect(joinSkirmish(guest.id, started.code)).resolves.toStrictEqual({ kind: "saved" });
  await expect(
    Promise.all([readCurrentTimer(host.id), readCurrentTimer(guest.id)]),
  ).resolves.toStrictEqual(timers);
});
