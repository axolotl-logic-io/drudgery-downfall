import { asc, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { missedMorning } from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import { inTurn, lockAccount } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { startedFight, startFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { changeSkirmish } from "@/server/features/skirmishes/skirmish-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";

type Stay = Pick<typeof skirmishFighters.$inferSelect, "joinedAt"> &
  Pick<typeof skirmishes.$inferSelect, "id" | "monster" | "endedAt" | "outcome">;

function fightsOf(user: UserId): Promise<readonly Stay[]> {
  return getDb()
    .select({
      id: skirmishes.id,
      monster: skirmishes.monster,
      joinedAt: skirmishFighters.joinedAt,
      endedAt: skirmishes.endedAt,
      outcome: skirmishes.outcome,
    })
    .from(skirmishFighters)
    .innerJoin(skirmishes, eq(skirmishes.id, skirmishFighters.skirmishId))
    .where(eq(skirmishFighters.userId, user))
    .orderBy(asc(skirmishFighters.joinedAt));
}

async function noFight(): Promise<void> {
  // The user starts with none.
}

async function fledFight(user: UserId): Promise<SkirmishId> {
  const id = await startedFight(user, GNOME.id);
  await changeSkirmish(user, { kind: "flee", skirmish: id });
  return id;
}

describe("saving a fight change", () => {
  test("a start keeps the fled fight as it ended", async () => {
    const { owner: user } = await missedMorning();
    const id = await fledFight(user.id);
    const started = await startedFight(user.id, GNOME.id);

    await expect(fightsOf(user.id)).resolves.toMatchObject([
      { id, outcome: "fled" },
      { id: started, monster: GNOME.id, endedAt: null, outcome: null },
    ]);
    expect((await readActivityNow(user.id)).skirmish?.id).toBe(started);
  });

  test.for([
    { before: "before any fight", prepare: noFight, fights: 1 },
    { before: "after a fled fight", prepare: fledFight, fights: 2 },
  ])("two starts at once $before start one", async ({ prepare, fights }) => {
    const { owner: user } = await missedMorning();
    await prepare(user.id);

    const settled = await inTurn(
      (tx) => lockAccount(tx, user.id),
      () => startFight(user.id, GNOME.id),
      () => startFight(user.id, GNOME.id),
    );

    expect(settled).toStrictEqual(
      expect.arrayContaining([
        { status: "fulfilled", value: { kind: "saved", code: expect.any(String) } },
        { status: "fulfilled", value: { kind: "busy" } },
      ]),
    );
    await expect(fightsOf(user.id)).resolves.toHaveLength(fights);
  });

  test("a refused change expires the reads that offered it", async () => {
    const { owner: user } = await missedMorning();
    await startedFight(user.id, GNOME.id);

    await expect(
      doesWriteExpireRead(
        () => readActivityNow(user.id),
        async () => {
          await expect(startFight(user.id, GNOME.id)).resolves.toStrictEqual({ kind: "busy" });
        },
      ),
    ).resolves.toBe(true);
  });
});
