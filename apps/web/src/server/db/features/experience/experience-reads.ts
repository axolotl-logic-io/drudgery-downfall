// The running totals a feedback notice compares before and after an action.
// The events that give and take them are in
// src/server/db/features/experience/experience-store.ts.

import type {
  FeedbackTotals,
  MonsterDamage,
  MonsterSlayings,
} from "@/domain/experience/feedback-totals.ts";
import type { MonsterId } from "@/domain/fights/monsters.ts";
import type { UserId } from "@/domain/ids.ts";
import { readActivityNow } from "@/server/db/features/health/health-reads.ts";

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

export { readFeedbackTotals };
