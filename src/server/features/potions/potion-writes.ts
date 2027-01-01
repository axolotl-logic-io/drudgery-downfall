import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { POTIONS } from "@/data/features/potions/potions.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import type { PotionCounts, PotionKind } from "@/domain/features/potions/potions.ts";
import type { FighterId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { potionByKind, restoredBy, totalPrice } from "@/rules/features/potions/potions.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import { lockAccounts } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { potions } from "@/server/shared/db/tables/potions.ts";
import { skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";

function buyPotions(user: UserId, counts: PotionCounts): Promise<WriteResult<"too-expensive">> {
  return saveChange(
    { name: "buyPotions", user, changed: { accounts: [user] } },
    async (tx): Promise<WriteResult<"too-expensive">> => {
      await lockAccounts(tx, [user]);
      const { now, activity } = await replayFrom(tx, user, { clock: sql`statement_timestamp()` });
      if (totalPrice(counts) > activity.gold) {
        return { kind: "too-expensive" };
      }
      await tx.insert(potions).values(
        POTIONS.flatMap(({ kind, price }) =>
          Array.from({ length: counts[kind] }, () => ({
            ownerId: user,
            kind,
            price,
            boughtAt: now,
          })),
        ),
      );
      return { kind: "saved" };
    },
  );
}

interface PotionUse {
  readonly potion: PotionKind;
  /** Someone else in the user's skirmish. */
  readonly fighter?: FighterId | undefined;
}

type UseResult = WriteResult<"none-left" | "no-effect" | "unavailable">;

async function personOf(
  tx: Transaction,
  user: UserId,
  fighter: FighterId | undefined,
): Promise<UserId | undefined> {
  if (fighter === undefined) {
    return user;
  }
  const [row] = await tx
    .select({ userId: skirmishFighters.userId })
    .from(skirmishFighters)
    .where(eq(skirmishFighters.id, fighter));
  return row?.userId;
}

function areTogether(a: Activity["skirmish"], b: Activity["skirmish"]): boolean {
  return a?.isFighting === true && b?.isFighting === true && a.id === b.id;
}

async function giveWithin(
  tx: Transaction,
  user: UserId,
  { potion: kind, fighter }: PotionUse,
  accounts: UserId[],
): Promise<UseResult> {
  const target = await personOf(tx, user, fighter);
  if (target === undefined) {
    return { kind: "unavailable" };
  }
  await lockAccounts(tx, [user, target]);
  const moment = { clock: sql`statement_timestamp()` };
  const { now, activity: own } = await replayFrom(tx, user, moment);
  const theirs = target === user ? own : (await replayFrom(tx, target, moment)).activity;
  if (target !== user && !areTogether(own.skirmish, theirs.skirmish)) {
    return { kind: "unavailable" };
  }
  const restored = restoredBy(potionByKind(kind), theirs.health);
  if (restored === 0) {
    return { kind: "no-effect" };
  }
  const oldest = tx
    .select({ id: potions.id })
    .from(potions)
    .where(and(eq(potions.ownerId, user), eq(potions.kind, kind), isNull(potions.usedAt)))
    .orderBy(potions.boughtAt, potions.id)
    .limit(1);
  const used = await tx
    .update(potions)
    .set({
      usedAt: now,
      usedOn: target,
      restored,
      skirmishId: own.skirmish?.isFighting === true ? own.skirmish.id : null,
    })
    .where(inArray(potions.id, oldest))
    .returning({ id: potions.id });
  if (used.length === 0) {
    return { kind: "none-left" };
  }
  accounts.push(target);
  return { kind: "saved" };
}

function givePotion(user: UserId, use: PotionUse): Promise<UseResult> {
  const accounts = [user];
  return saveChange({ name: "givePotion", user, changed: { accounts } }, (tx) =>
    giveWithin(tx, user, use, accounts),
  );
}

export type { PotionUse };
export { buyPotions, givePotion };
