import { eq, sql } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { giveLure } from "#tests/shared/test-database/stored-lure-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import { SKIRMISH_CODE, type SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { monsterById } from "@/rules/features/fights/monsters.ts";
import { startSkirmish } from "@/server/features/skirmishes/skirmish-writes.ts";
import { randomCode } from "@/server/shared/crypto.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { SKIRMISH_CODE_CHARACTERS, SKIRMISH_CODE_LENGTH } from "@/shared/constants/skirmishes.ts";

/** Starts a correspondence fight as the site does, for someone with the monster's lure. */
async function startFight(
  user: UserId,
  monster: MonsterId,
): Promise<Awaited<ReturnType<typeof startSkirmish>>> {
  await giveLure(user, monster);
  return await startSkirmish(user, { monster, timer: undefined });
}

/** Starts a correspondence fight, and answers with its id. */
async function startedFight(user: UserId, monster: MonsterId): Promise<SkirmishId> {
  const started = await startFight(user, monster);
  requireTestCondition(started.kind === "saved", "The fight did not start");
  const [fight] = await getDb()
    .select({ id: skirmishes.id })
    .from(skirmishes)
    .where(eq(skirmishes.code, started.code));
  requireTestCondition(fight !== undefined, "The fight was not stored");
  return fight.id;
}

/** Stores a correspondence fight that started in the past. */
async function seedFight(
  user: User,
  monster: MonsterId,
  startedAt: Date,
  {
    fledAt,
    slainAt,
  }: {
    readonly fledAt?: Date;
    readonly slainAt?: Date;
  } = {},
): Promise<SkirmishId> {
  return await getDb().transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        healthSince: sql`least(${users.healthSince}, ${startedAt.toISOString()}::timestamptz)`,
      })
      .where(eq(users.id, user.id));
    const sheet = monsterById(monster);
    requireTestCondition(sheet !== undefined, "The fight has no stat sheet");
    const [record] = await tx
      .insert(skirmishes)
      .values({
        code: SKIRMISH_CODE.parse(randomCode(SKIRMISH_CODE_CHARACTERS, SKIRMISH_CODE_LENGTH)),
        hostId: user.id,
        monster,
        startedAt,
        endedAt: fledAt ?? null,
        outcome: fledAt === undefined ? null : "fled",
      })
      .returning({ id: skirmishes.id });
    requireTestCondition(record !== undefined, "The fight was not stored");
    const { id } = record;
    await tx.insert(skirmishFighters).values({
      skirmishId: id,
      userId: user.id,
      joinedAt: startedAt,
    });
    if (slainAt !== undefined) {
      const [goal] = await tx
        .insert(goals)
        .values({ userId: user.id, name: "Garden", motivation: "Fresh food" })
        .returning({ id: goals.id });
      await tx.insert(events).values(
        Array.from({ length: sheet.hitPoints }, (): typeof events.$inferInsert => ({
          userId: user.id,
          event: "checking-off",
          goalId: goal?.id,
          source: crypto.randomUUID(),
          gainedAt: slainAt,
          recordedAt: slainAt,
          checkOffCadence: "daily",
          skirmishId: id,
        })),
      );
    }
    return id;
  });
}

export { seedFight, startedFight, startFight };
