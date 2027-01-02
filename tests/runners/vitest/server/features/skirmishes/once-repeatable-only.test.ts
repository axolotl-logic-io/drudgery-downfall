import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { readActivity } from "#tests/runners/vitest/server/shared/activity-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GLUTTON, sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight, startedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { ONCE_REPEATABLE_ONLY } from "@/data/features/fights/monsters.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { checkOffDamage } from "@/rules/features/fights/monsters.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { readSkirmishFor } from "@/server/features/skirmishes/skirmish-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import { MS_PER_HOUR } from "@/shared/constants/time.ts";

const STARTED = new Date("2026-06-08T08:00:00Z");
const WORKED = new Date("2026-06-08T12:00:00Z");
const ENDED = new Date("2026-06-09T08:00:00Z");

interface CheckOffs {
  readonly count: number;
  readonly at: Date;
  readonly cadence?: Cadence;
}

/** Enough check-offs to kill any of the monsters here. */
const DEADLY = { count: 20, at: WORKED };

/** Links finished subgoals to the fight, one-off ones if there is no cadence. */
async function linkCheckOffs(
  user: User,
  fight: SkirmishId,
  { count, at, cadence }: CheckOffs,
): Promise<void> {
  await getDb()
    .insert(events)
    .values(
      Array.from({ length: count }, () => ({
        userId: user.id,
        event: "checking-off" as const,
        source: crypto.randomUUID(),
        gainedAt: at,
        recordedAt: at,
        checkOffCadence: cadence,
        skirmishId: fight,
      })),
    );
}

/** How a fight stands for its fighter, and what it gave and cost them. */
async function standing(user: User, fight: SkirmishId) {
  const [stored] = await getDb()
    .select({ code: skirmishes.code })
    .from(skirmishes)
    .where(eq(skirmishes.id, fight));
  const found = stored && (await readSkirmishFor(user.id, stored.code));
  requireTestCondition(found !== undefined, "The fight was not found");
  const { view, viewer } = found;
  const { health, gold, feedback, skirmish } = await readActivityNow(user.id);
  return {
    hitPointsLeft: view.hitPointsLeft,
    outcome: view.outcome,
    log: view.log.map(({ kind }) => kind),
    damage: viewer.damage,
    result: skirmish?.result,
    health,
    gold,
    feedback,
  };
}

interface OldFight {
  readonly monster: MonsterId;
  readonly how: string;
  readonly seed: (user: User, monster: MonsterId) => Promise<SkirmishId>;
}

const WAYS: readonly Omit<OldFight, "monster">[] = [
  { how: "still going on", seed: (user, monster) => seedFight(user, monster, STARTED) },
  {
    how: "that the host fled",
    seed: (user, monster) => seedFight(user, monster, STARTED, { fledAt: ENDED }),
  },
  {
    how: "that closed without a saved result",
    seed: async (user, monster) => {
      const fight = await seedFight(user, monster, STARTED);
      await getDb()
        .update(skirmishFighters)
        .set({ leftAt: ENDED })
        .where(eq(skirmishFighters.skirmishId, fight));
      return fight;
    },
  },
];

const OLD_FIGHTS: readonly OldFight[] = WAYS.flatMap((way) =>
  (["glutton", "ifrit"] as const).map((monster) => ({ monster, ...way })),
);

test.for(OLD_FIGHTS)(
  "one-off check-offs from when they couldn't hurt the $monster change nothing in a fight $how",
  async ({ monster, seed }) => {
    const owner = await testUser();
    const fight = await seed(owner, monster);
    const before = await standing(owner, fight);

    await linkCheckOffs(owner, fight, DEADLY);

    await expect(standing(owner, fight)).resolves.toStrictEqual({
      ...before,
      feedback: { ...before.feedback, checkOffs: expect.any(Number) },
    });

    await linkCheckOffs(owner, fight, { ...DEADLY, cadence: "daily" });

    await expect(standing(owner, fight)).resolves.not.toMatchObject({ damage: before.damage });
  },
);

test.for(["glutton", "ifrit"] as const)(
  "a one-off check-off hurts the %s since any subgoal does",
  async (monster) => {
    const owner = await testUser();
    const { until } = ONCE_REPEATABLE_ONLY;
    const fight = await seedFight(owner, monster, STARTED);
    await linkCheckOffs(owner, fight, { count: 1, at: new Date(until.getTime() - 1) });
    await linkCheckOffs(owner, fight, { count: 1, at: until });
    const { skirmish } = await readActivity(owner.id, new Date(until.getTime() + MS_PER_HOUR));

    const sheet = sampleMonster(monster);
    expect(skirmish?.hitPointsLeft).toBe(sheet.hitPoints - checkOffDamage(sheet));
  },
);

test("someone with only one-off subgoals can start a fight against the Glutton", async () => {
  const owner = await testUser();
  const goal = await testData(owner).goal("Errands");
  const call = await testData(owner).task(goal, "Call the bank");
  const { tasks } = await startingPassages(owner.id, goal.id);

  const fight = await startedFight(owner.id, GLUTTON.id);
  await writePassageContents(owner.id, goal.id, tasks.id, {
    kind: "check",
    id: call.id,
    checkedOff: true,
  });

  await expect(
    getDb().select({ id: events.id }).from(events).where(eq(events.skirmishId, fight)),
  ).resolves.toHaveLength(1);
});
