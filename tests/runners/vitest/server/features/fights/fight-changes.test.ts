// What a start does to a fled fight, and starts made at the same time.

import { asc, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { missedMorning } from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import {
  inTurn,
  lockAccount,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { FIGHT_ID, type FightId } from "@/domain/features/fights/fight.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";

const START = { kind: "start", monster: GNOME.id } as const;

function fightsOf(
  user: UserId,
): Promise<readonly (typeof fightRecords.$inferSelect)[]> {
  return getDb()
    .select()
    .from(fightRecords)
    .where(eq(fightRecords.userId, user))
    .orderBy(asc(fightRecords.startedAt));
}

async function lastFightId(user: UserId): Promise<FightId> {
  return FIGHT_ID.parse((await fightsOf(user)).at(-1)?.id);
}

async function noFight(): Promise<void> {
  // The user starts with none.
}

// Starts a fight and flees it, which keeps its database slot.
async function fledFight(user: UserId): Promise<FightId> {
  await changeFight(user, START);
  const id = await lastFightId(user);
  await changeFight(user, { kind: "flee", fight: id });
  return id;
}

describe("saving a fight change", () => {
  test("a start closes the fled fight just after its end", async () => {
    const { owner: user } = await missedMorning();
    const id = await fledFight(user.id);

    await expect(changeFight(user.id, START)).resolves.toBe("saved");

    const [fled, started, ...others] = await fightsOf(user.id);

    expect(others).toStrictEqual([]);
    expect(fled?.id).toBe(id);
    expect(fled?.closedAt?.getTime()).toBe((fled?.fledAt?.getTime() ?? 0) + 1);
    expect(started).toMatchObject({
      userId: user.id,
      startedBy: user.id,
      monster: GNOME.id,
      fledAt: null,
      closedAt: null,
    });
    expect((await readActivityNow(user.id)).fight?.id).toBe(started?.id);
  });

  test.for([
    { before: "before any fight", prepare: noFight, fights: 1 },
    { before: "after a fled fight", prepare: fledFight, fights: 2 },
  ])("two starts at once $before start one", async ({ prepare, fights }) => {
    const { owner: user } = await missedMorning();
    await prepare(user.id);

    const settled = await inTurn(
      (tx) => lockAccount(tx, user.id),
      () => changeFight(user.id, START),
      () => changeFight(user.id, START),
    );

    expect(
      new Set(settled.map((each) => each.status === "fulfilled" && each.value)),
    ).toStrictEqual(new Set(["saved", "unavailable"]));
    await expect(fightsOf(user.id)).resolves.toHaveLength(fights);
  });

  test("an account that no longer exists starts nothing", async () => {
    const missing = sampleUserId();

    await expect(changeFight(missing, START)).resolves.toBe("unavailable");
  });

  test("a refused change expires the reads that offered it", async () => {
    const { owner: user } = await missedMorning();
    await changeFight(user.id, START);

    await expect(
      doesWriteExpireRead(
        () => readActivityNow(user.id),
        async () => {
          await expect(changeFight(user.id, START)).resolves.toBe(
            "unavailable",
          );
        },
      ),
    ).resolves.toBe(true);
  });
});
