// The running totals a feedback notice compares before and after an action.
// The events that give and take them are in
// src/server/db/features/experience/experience-writes.ts.

import { and, desc, eq } from "drizzle-orm";
import type { Experience } from "@/domain/experience/experience.ts";
import type {
  FeedbackTotals,
  MonsterDamage,
  MonsterSlayings,
} from "@/domain/experience/feedback-totals.ts";
import type { MonsterId } from "@/domain/fights/monsters.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { readActivityNow } from "@/server/db/features/health/health-reads.ts";
import type { Database } from "@/server/db/shared/client.ts";
import { events, sharedHealing } from "@/server/db/tables/events.ts";

// Use the same replay as Home. Healing is the amount actually
// restored after the cap, and a hit can deal fractional damage.
async function readFeedbackTotals(user: UserId): Promise<FeedbackTotals> {
  const { experience, entries } = await readActivityNow(user);
  let healing = 0;
  let wordSaves = 0;
  const damage = new Map<MonsterId, MonsterDamage>();
  const slain = new Map<MonsterId, MonsterSlayings>();
  for (const entry of entries) {
    healing += Math.max(0, entry.health);
    if (entry.kind === "word-save") {
      wordSaves += 1;
    }
    if (entry.kind === "checking-off" || entry.kind === "word-save") {
      for (const {
        monster: { id, name },
        damage: dealt,
      } of entry.hits) {
        const amount = (damage.get(id)?.amount ?? 0) + dealt;
        damage.set(id, { monster: { id, name }, amount });
      }
    } else if (entry.kind === "slaying") {
      const { id, name } = entry.monster;
      const count = (slain.get(id)?.count ?? 0) + 1;
      slain.set(id, { monster: { id, name }, count });
    }
  }
  return {
    experience: experience.experience,
    checkOffs: experience.counts["checking-off"],
    wordSaves,
    healing,
    damage: [...damage.values()],
    slain: [...slain.values()],
  };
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

export { latestCheckOff, readExperience, readFeedbackTotals };
