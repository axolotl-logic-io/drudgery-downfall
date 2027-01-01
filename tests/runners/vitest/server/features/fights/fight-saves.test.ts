import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { missedMorning } from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import { inTurn, writeWhileHeld } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { changeSkirmish } from "@/server/features/skirmishes/skirmish-writes.ts";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import { bothOutcomes, changeTasks, finishedFights } from "./finished-fights-test-kit.ts";

async function storedResult(id: SkirmishId): Promise<unknown> {
  const [row] = await getDb()
    .select({ result: skirmishFighters.result })
    .from(skirmishFighters)
    .where(eq(skirmishFighters.skirmishId, id));
  return row?.result;
}

function lockFight(tx: Transaction, id: SkirmishId): Promise<unknown> {
  return tx
    .select()
    .from(skirmishFighters)
    .where(eq(skirmishFighters.skirmishId, id))
    .for("update")
    .execute();
}

async function fledGnome(user: UserId): Promise<SkirmishId> {
  const fight = await startedFight(user, GNOME.id);
  await changeSkirmish(user, { kind: "flee", skirmish: fight });
  return fight;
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
      { status: "fulfilled", value: { kind: "saved" } },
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
      changeSkirmish(owner.id, { kind: "undo-flee", skirmish: fight }),
    ).resolves.toStrictEqual({
      kind: "saved",
    });

    await expect(storedResult(fight)).resolves.toBeNull();
    expect((await readActivityNow(owner.id)).skirmish?.id).toBe(fight);
  });

  test("makes the fight run again when a save comes just before it", async () => {
    const setup = await missedMorning();
    const { owner, stretch } = setup;
    const fight = await fledGnome(owner.id);

    const settled = await inTurn(
      (tx) => lockFight(tx, fight),
      () => changeTasks(setup, { kind: "remove", id: stretch.id }),
      () => changeSkirmish(owner.id, { kind: "undo-flee", skirmish: fight }),
    );

    expect(settled).toMatchObject([
      { status: "fulfilled", value: { kind: "saved" } },
      { status: "fulfilled", value: { kind: "saved" } },
    ]);
    await expect(storedResult(fight)).resolves.toBeNull();
    expect((await readActivityNow(owner.id)).skirmish?.id).toBe(fight);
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
          .update(skirmishFighters)
          .set({ result: null })
          .where(eq(skirmishFighters.skirmishId, fight));
        await tx
          .update(skirmishes)
          .set({ endedAt: null, outcome: null })
          .where(eq(skirmishes.id, fight));
      },
      () => changeTasks(setup, { kind: "remove", id: stretch.id }),
    );

    expect(settled).toMatchObject({
      status: "fulfilled",
      value: { kind: "saved" },
    });
    await expect(storedResult(fight)).resolves.toBeNull();
    expect((await readActivityNow(owner.id)).skirmish?.id).toBe(fight);
  });
});
