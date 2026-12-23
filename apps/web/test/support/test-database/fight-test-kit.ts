import { eq, sql } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import { FIGHT_ID, type FightId } from "@/domain/features/fights/fight.ts";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import { monsterById } from "@/rules/features/fights/monsters.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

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
    if (slainAt !== undefined) {
      // A check-off hits only from a grimoire that is open to the user.
      const [grimoire] = await tx
        .insert(grimoires)
        .values({ userId: user.id, name: "Garden" })
        .returning({ id: grimoires.id });
      await tx.insert(events).values(
        Array.from(
          { length: sheet.hitPoints },
          (): typeof events.$inferInsert => ({
            userId: user.id,
            event: "checking-off",
            grimoireId: grimoire?.id,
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
