import { and, eq, sql } from "drizzle-orm";
import type { User } from "@/domain/accounts/user.ts";
import { FIGHT_ID, type FightId } from "@/domain/fights/fight.ts";
import type { MonsterId } from "@/domain/fights/monsters.ts";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { events } from "@/server/infrastructure/db/tables/events.ts";
import {
  fighters,
  fightRecords,
} from "@/server/infrastructure/db/tables/fights.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { ensureLife } from "@/server/writes/grimoires/store.ts";
import { monsterById } from "@/shared/rules/fights/monsters.ts";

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
): Promise<FightId> {
  if (slainAt !== undefined) {
    await ensureLife(user.id);
  }
  return await getDb().transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        healthSince: sql`least(${users.healthSince}, ${startedAt.toISOString()}::timestamptz)`,
      })
      .where(eq(users.id, user.id));
    const sheet = monsterById(monster);
    if (sheet === undefined) {
      throw new Error("Missing fight fixture stat sheet");
    }
    const closedAt = fledAt ?? (slainAt && new Date(slainAt.getTime() + 1));
    const [record] = await tx
      .insert(fightRecords)
      .values({
        userId: user.id,
        startedBy: user.id,
        monster,
        startedAt,
        closedAt,
        fledAt,
      })
      .returning({ id: fightRecords.id });
    const id = FIGHT_ID.parse(record?.id);
    await tx.insert(fighters).values({
      fightId: id,
      userId: user.id,
      joinedAt: startedAt,
      leftAt: closedAt,
      reason: closedAt && "closed",
    });
    if (slainAt !== undefined) {
      const [life] = await tx
        .select({ id: quests.id })
        .from(quests)
        .where(and(eq(quests.userId, user.id), eq(quests.life, true)));
      if (life === undefined) {
        throw new Error("Missing Life grimoire for fight fixture check-offs");
      }
      await tx.insert(events).values(
        Array.from(
          { length: sheet.hitPoints },
          (): typeof events.$inferInsert => ({
            userId: user.id,
            event: "checking-off",
            questId: life.id,
            source: crypto.randomUUID(),
            gainedAt: slainAt,
            recordedAt: slainAt,
            checkOffCadence: "daily",
          }),
        ),
      );
    }
    return id;
  });
}

export { seedFight };
