// Saves of a finished fight beside each other, and beside the Undo of a Flee.

import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { missedMorning } from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import {
  inTurn,
  writeWhileHeld,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import type { FightId } from "@/domain/features/fights/fight.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
import {
  bothOutcomes,
  changeTasks,
  finishedFights,
} from "./finished-fights-test-kit.ts";

async function storedResult(id: FightId): Promise<unknown> {
  const [row] = await getDb()
    .select({ result: fightRecords.result })
    .from(fightRecords)
    .where(eq(fightRecords.id, id));
  return row?.result;
}

function lockFight(tx: Transaction, id: FightId): Promise<unknown> {
  return tx
    .select()
    .from(fightRecords)
    .where(eq(fightRecords.id, id))
    .for("update")
    .execute();
}

async function fledGnome(user: UserId): Promise<FightId> {
  await changeFight(user, { kind: "start", monster: GNOME.id });
  const { fight } = await readActivityNow(user);
  requireTestCondition(fight !== undefined, "The fight did not start");
  await changeFight(user, { kind: "flee", fight: fight.id });
  return fight.id;
}

describe("saving a finished fight", () => {
  test("keeps it as it was when two writes save it at once", async () => {
    const setup = await finishedFights();
    const { owner, stretch } = setup;
    const other = await testData(owner).grimoire("Evening");
    const before = await bothOutcomes(setup);

    const settled = await inTurn(
      (tx) => lockFight(tx, setup.fight),
      () => changeTasks(setup, { kind: "remove", id: stretch.id }),
      () => changeGrimoireStatus(owner.id, other.id, "deleted"),
    );

    expect(settled).toMatchObject([
      { status: "fulfilled", value: { kind: "saved" } },
      { status: "fulfilled", value: "saved" },
    ]);
    await expect(bothOutcomes(setup)).resolves.toStrictEqual(before);
  });
});

describe("the Undo of a Flee", () => {
  test("makes a saved fight run again", async () => {
    const setup = await missedMorning();
    const { owner, stretch } = setup;
    const fight = await fledGnome(owner.id);
    await changeTasks(setup, { kind: "remove", id: stretch.id });

    await expect(storedResult(fight)).resolves.toMatchObject({
      outcome: "fled",
    });
    await expect(
      changeFight(owner.id, { kind: "undo-flee", fight }),
    ).resolves.toBe("saved");

    await expect(storedResult(fight)).resolves.toBeNull();
    expect((await readActivityNow(owner.id)).fight?.id).toBe(fight);
  });

  test("makes the fight run again when a save comes just before it", async () => {
    const setup = await missedMorning();
    const { owner, stretch } = setup;
    const fight = await fledGnome(owner.id);

    const settled = await inTurn(
      (tx) => lockFight(tx, fight),
      () => changeTasks(setup, { kind: "remove", id: stretch.id }),
      () => changeFight(owner.id, { kind: "undo-flee", fight }),
    );

    expect(settled).toMatchObject([
      { status: "fulfilled", value: { kind: "saved" } },
      { status: "fulfilled", value: "saved" },
    ]);
    await expect(storedResult(fight)).resolves.toBeNull();
    expect((await readActivityNow(owner.id)).fight?.id).toBe(fight);
  });

  test("keeps the fight running when a save waits for it", async () => {
    const setup = await missedMorning();
    const { owner, stretch } = setup;
    const fight = await fledGnome(owner.id);

    const [settled] = await writeWhileHeld(
      async (tx, startWrites) => {
        await lockFight(tx, fight);
        await startWrites();
        await tx
          .update(fightRecords)
          .set({ fledAt: null, result: null })
          .where(eq(fightRecords.id, fight));
      },
      () => changeTasks(setup, { kind: "remove", id: stretch.id }),
    );

    expect(settled).toMatchObject({
      status: "fulfilled",
      value: { kind: "saved" },
    });
    await expect(storedResult(fight)).resolves.toBeNull();
    expect((await readActivityNow(owner.id)).fight?.id).toBe(fight);
  });
});
