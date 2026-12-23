// The statements a fight change sends, and changes made at the same time.

import { asc, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { FIGHT_ID, type FightId } from "@/domain/features/fights/fight.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
import { parseUserId } from "@/shared/text/ids.ts";
import { GNOME } from "../../support/fights-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { seedFight } from "../../support/test-database/fight-test-kit.ts";
import {
  lockAccount,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { morning } from "../health/health-morning-test-kit.ts";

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

describe("saving a fight change", () => {
  test("every change takes two statements, and one it refuses takes one", async () => {
    const { owner: user } = await morning();
    await seedFight(user, GNOME.id, await testDatabaseTime(-2), {
      fledAt: await testDatabaseTime(-1),
    });

    await expect(
      statementsOf(() => changeFight(user.id, START)),
    ).resolves.toHaveLength(2);
    await expect(
      statementsOf(() => changeFight(user.id, START)),
    ).resolves.toHaveLength(1);

    const id = await lastFightId(user.id);
    await expect(
      statementsOf(() => changeFight(user.id, { kind: "flee", fight: id })),
    ).resolves.toHaveLength(2);
    await expect(
      statementsOf(() =>
        changeFight(user.id, { kind: "undo-flee", fight: id }),
      ),
    ).resolves.toHaveLength(2);
    await changeFight(user.id, { kind: "flee", fight: id });

    // This one also closes the fight the user fled.
    await expect(
      statementsOf(() => changeFight(user.id, START)),
    ).resolves.toHaveLength(2);
  });

  test("a start closes the fled fight just after its end", async () => {
    const { owner: user } = await morning();
    await changeFight(user.id, START);
    const id = await lastFightId(user.id);
    await changeFight(user.id, { kind: "flee", fight: id });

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
  });

  test("two starts that both replace a fled fight start one", async () => {
    const { owner: user } = await morning();
    await changeFight(user.id, START);
    const id = await lastFightId(user.id);
    await changeFight(user.id, { kind: "flee", fight: id });

    const settled = await writeWhileHeld(
      async (tx, startWrites) => {
        await lockAccount(tx, user.id);
        await startWrites();
      },
      () => changeFight(user.id, START),
      () => changeFight(user.id, START),
    );

    expect(
      new Set(settled.map((each) => each.status === "fulfilled" && each.value)),
    ).toStrictEqual(new Set(["saved", "unavailable"]));
    await expect(fightsOf(user.id)).resolves.toHaveLength(2);
  });

  test("an account that no longer exists starts nothing", async () => {
    const missing = parseUserId(crypto.randomUUID());
    requireTestCondition(missing !== undefined, "The id is not a UUID");

    await expect(changeFight(missing, START)).resolves.toBe("unavailable");
  });
});
