import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { inTurn, lockAccount } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { GLUTTON, GNOME, sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { giveLure } from "#tests/shared/test-database/stored-lure-test-kit.ts";
import { seedSkirmish } from "#tests/shared/test-database/stored-skirmish-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { potionByKind } from "@/rules/features/potions/potions.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { buyLure } from "@/server/features/lures/lure-writes.ts";
import { buyPotion } from "@/server/features/potions/potion-writes.ts";
import { joinSkirmish, startSkirmish } from "@/server/features/skirmishes/skirmish-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { lures } from "@/server/shared/db/tables/lures.ts";

const SAVED = { kind: "saved" };
const CHANGE = 7;

async function userWithGold(gold: number): Promise<User> {
  const user = await testUser();
  await getDb()
    .insert(events)
    .values({ userId: user.id, event: "checking-off", source: crypto.randomUUID(), gold });
  return user;
}

async function pricesPaid(user: UserId): Promise<readonly number[]> {
  const rows = await getDb()
    .select({ price: lures.price })
    .from(lures)
    .where(eq(lures.ownerId, user));
  return rows.map(({ price }) => price);
}

async function unlockedMonsters(user: UserId): Promise<readonly string[]> {
  const { bestiary } = await readActivityNow(user);
  return bestiary.filter(({ locked }) => !locked).map(({ monster }) => monster.id);
}

describe("buying a lure", () => {
  test("unlocks its monster and takes its price", async () => {
    const { id } = await userWithGold(GLUTTON.lurePrice + CHANGE);

    await expect(unlockedMonsters(id)).resolves.toStrictEqual([]);
    await expect(buyLure(id, GLUTTON.id)).resolves.toStrictEqual(SAVED);
    await expect(unlockedMonsters(id)).resolves.toStrictEqual([GLUTTON.id]);
    await expect(pricesPaid(id)).resolves.toStrictEqual([GLUTTON.lurePrice]);
    await expect(readActivityNow(id)).resolves.toMatchObject({ gold: CHANGE });
  });

  test("is refused with one gold too little", async () => {
    const { id } = await userWithGold(GLUTTON.lurePrice - 1);

    await expect(buyLure(id, GLUTTON.id)).resolves.toStrictEqual({ kind: "too-expensive" });
    await expect(pricesPaid(id)).resolves.toStrictEqual([]);
    await expect(readActivityNow(id)).resolves.toMatchObject({ gold: GLUTTON.lurePrice - 1 });
  });

  test("a second time charges nothing", async () => {
    const { id } = await userWithGold(GNOME.lurePrice * 2);
    await buyLure(id, GNOME.id);

    await expect(buyLure(id, GNOME.id)).resolves.toStrictEqual(SAVED);
    await expect(pricesPaid(id)).resolves.toStrictEqual([GNOME.lurePrice]);
    await expect(readActivityNow(id)).resolves.toMatchObject({ gold: GNOME.lurePrice });
  });

  test("in two tabs at the same moment charges once", async () => {
    const { id } = await userWithGold(GNOME.lurePrice * 2);
    const bought = await inTurn(
      (tx) => lockAccount(tx, id),
      () => buyLure(id, GNOME.id),
      () => buyLure(id, GNOME.id),
    );

    expect(bought).toStrictEqual([
      { status: "fulfilled", value: SAVED },
      { status: "fulfilled", value: SAVED },
    ]);
    await expect(pricesPaid(id)).resolves.toStrictEqual([GNOME.lurePrice]);
    await expect(readActivityNow(id)).resolves.toMatchObject({ gold: GNOME.lurePrice });
  });

  test("leaves less gold for potions, and potions leave less for lures", async () => {
    const { price } = potionByKind("healing");
    const { id } = await userWithGold(GNOME.lurePrice + price);
    await buyLure(id, GNOME.id);

    await expect(buyPotion(id, "healing")).resolves.toMatchObject(SAVED);
    await expect(readActivityNow(id)).resolves.toMatchObject({ gold: 0 });
    await expect(buyPotion(id, "healing")).resolves.toStrictEqual({ kind: "too-expensive" });
    await expect(buyLure(id, GLUTTON.id)).resolves.toStrictEqual({ kind: "too-expensive" });
  });
});

describe("a monster whose lure the user doesn't own", () => {
  test.for([
    { mode: "live", timer: { workMinutes: 50, breakMinutes: 10 } },
    { mode: "correspondence", timer: undefined },
  ])("can't be fought in a $mode fight until they buy it", async ({ timer }) => {
    const user = await userWithGold(GNOME.lurePrice);
    const data = testData(user);
    await data.task(await data.goal(), "Stretch");
    const fight = { monster: GNOME.id, timer };

    await expect(startSkirmish(user.id, fight)).resolves.toStrictEqual({ kind: "locked" });

    await buyLure(user.id, GNOME.id);

    await expect(startSkirmish(user.id, fight)).resolves.toMatchObject(SAVED);
  });

  test("stays locked when they own another monster's lure", async () => {
    const user = await testUser();
    await giveLure(user.id, GLUTTON.id);

    await expect(
      startSkirmish(user.id, { monster: GNOME.id, timer: undefined }),
    ).resolves.toStrictEqual({ kind: "locked" });
  });

  test("can be fought in someone else's fight, which gives no lure", async () => {
    const code = await seedSkirmish(await testUser());
    const guest = await testUser();

    await expect(joinSkirmish(guest.id, code)).resolves.toStrictEqual(SAVED);

    const { skirmish } = await readActivityNow(guest.id);

    expect(skirmish?.monster.id).toBe(sampleMonster("minotaur").id);
    await expect(unlockedMonsters(guest.id)).resolves.toStrictEqual([]);
  });
});
