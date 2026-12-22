// Each user's event counts, one row per point (src/server/db/tables/events.ts).
// The writes that save what a user does add and take back counts in the same
// transaction, so a point is there exactly while what gave it stands. A
// check-off is given in src/server/db/features/experience/check-off-parts.ts.
import { and, desc, eq, inArray } from "drizzle-orm";
import type { RecordedEventKind } from "@/domain/experience/experience.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { events } from "@/server/db/tables/events.ts";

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

// Takes back the newest check-off of each task, by its number, whoever gained
// it.
async function takeBackCheckOffs(
  tx: Transaction,
  questId: GrimoireId,
  sources: readonly string[],
): Promise<void> {
  if (sources.length === 0) {
    return;
  }
  const newest = tx
    .selectDistinctOn([events.source], { id: events.id })
    .from(events)
    .where(
      and(
        eq(events.questId, questId),
        eq(events.event, "checking-off"),
        inArray(events.source, [...sources]),
      ),
    )
    .orderBy(events.source, desc(events.gainedAt), desc(events.id));
  await tx.delete(events).where(inArray(events.id, newest));
}

export { recordEvents, takeBackCheckOffs };
