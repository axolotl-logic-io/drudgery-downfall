// Each user's event counts, one row per point (src/server/infrastructure/db/tables/events.ts).
// The stores that save what a user does gain and lose counts in the same
// transaction, so a point is there exactly while what gave it stands.
import { and, desc, eq, inArray, ne, type SQL } from "drizzle-orm";
import type {
  Database,
  Transaction,
} from "@/server/infrastructure/db/client.ts";
import {
  events,
  sharedHealing,
} from "@/server/infrastructure/db/tables/events.ts";
import { grimoireMembers } from "@/server/infrastructure/db/tables/grimoire-members.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { readActivityNow } from "@/server/reads/health/health-store.ts";
import type {
  Event,
  Experience,
  RecordedEventKind,
} from "@/shared/domain/experience/experience.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import type { Cadence } from "@/shared/domain/streaks/streaks.ts";

// Who gains counts, and the quest they did it in.
interface PointGainer {
  readonly user: UserId;
  readonly questId: GrimoireId;
  readonly at?: Date;
}

// Gives the user a point in the event for each source. The transaction
// must lock the acting account before the quest to match account deletion.
async function recordEvents(
  tx: Transaction,
  { user, questId, at }: PointGainer,
  event: RecordedEventKind,
  sources: readonly string[],
): Promise<void> {
  if (sources.length === 0) {
    return;
  }
  await tx.insert(events).values(
    sources.map((source) => ({
      userId: user,
      event,
      questId,
      source,
      gainedAt: at,
      recordedAt: at,
    })),
  );
}

// The author keeps their experience and hit. For a recurring check-off,
// snapshot the other people who share its healing in the same transaction.
async function recordCheckOff(
  tx: Transaction,
  { user, questId }: PointGainer,
  {
    source,
    cadence,
  }: { readonly source: string; readonly cadence: Cadence | undefined },
  times?: {
    readonly gainedAt: SQL;
    readonly recordedAt: Date;
  },
): Promise<void> {
  const [event] = await tx
    .insert(events)
    .values({
      userId: user,
      questId,
      source,
      event: "checking-off",
      checkOffCadence: cadence,
      ...times,
    })
    .returning({ id: events.id });
  if (event === undefined || cadence === undefined) {
    return;
  }
  const recipients = await tx
    .select({ userId: quests.userId })
    .from(quests)
    .where(and(eq(quests.id, questId), ne(quests.userId, user)))
    .unionAll(
      tx
        .select({ userId: grimoireMembers.userId })
        .from(grimoireMembers)
        .where(
          and(
            eq(grimoireMembers.questId, questId),
            ne(grimoireMembers.userId, user),
          ),
        ),
    );
  if (recipients.length > 0) {
    await tx
      .insert(sharedHealing)
      .values(recipients.map(({ userId }) => ({ userId, eventId: event.id })));
  }
}

// Takes back the newest point the event gained from each source, whoever
// gained it.
async function takeBackEvents(
  database: Database,
  event: Event,
  questId: GrimoireId,
  sources: readonly string[],
): Promise<void> {
  if (sources.length === 0) {
    return;
  }
  const newest = database
    .selectDistinctOn([events.source], { id: events.id })
    .from(events)
    .where(
      and(
        eq(events.questId, questId),
        eq(events.event, event),
        inArray(events.source, [...sources]),
      ),
    )
    .orderBy(events.source, desc(events.gainedAt), desc(events.id));
  await database.delete(events).where(inArray(events.id, newest));
}

async function latestCheckOff(
  db: Database,
  questId: GrimoireId,
  taskNumber: number,
): Promise<
  | (typeof events.$inferSelect & { readonly recipients: readonly string[] })
  | undefined
> {
  const [row] = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.questId, questId),
        eq(events.event, "checking-off"),
        eq(events.source, String(taskNumber)),
      ),
    )
    .orderBy(desc(events.gainedAt), desc(events.id))
    .limit(1);
  if (row === undefined) {
    return undefined;
  }
  if (row.checkOffCadence === null) {
    return { ...row, recipients: [] };
  }
  const recipients = await db
    .select({ userId: sharedHealing.userId })
    .from(sharedHealing)
    .where(eq(sharedHealing.eventId, row.id))
    .orderBy(sharedHealing.userId);
  return { ...row, recipients: recipients.map(({ userId }) => userId) };
}

// Experience includes slayings from the same cached replay Home reads.
async function readExperience(user: UserId): Promise<Experience> {
  const { experience } = await readActivityNow(user);
  return experience;
}

export {
  latestCheckOff,
  readExperience,
  recordCheckOff,
  recordEvents,
  takeBackEvents,
};
