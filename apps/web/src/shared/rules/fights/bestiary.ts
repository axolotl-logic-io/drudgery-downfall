import { MASTERY_SLAYINGS, MONSTERS } from "@/data/features/fights/monsters.ts";
import type {
  Bestiary,
  BestiaryRecord,
} from "@/domain/features/fights/bestiary.ts";
import type { Monster, MonsterId } from "@/domain/features/fights/monsters.ts";
import { localDate } from "@/shared/rules/streaks/streaks.ts";

interface Slaying {
  readonly at: Date;
  readonly monster: Monster;
}

// Summarize the reader's slayings in replay order.
function bestiaryOf(
  slayings: readonly Slaying[],
  circle: number,
  timeZone: string,
): Bestiary {
  const records = new Map<MonsterId, { count: number; latest: Slaying }>();
  for (const slaying of slayings) {
    const {
      monster: { id },
    } = slaying;
    records.set(id, {
      count: (records.get(id)?.count ?? 0) + 1,
      latest: slaying,
    });
  }
  return {
    total: slayings.length,
    rows: MONSTERS.map((monster) => {
      const record = records.get(monster.id);
      let slain: BestiaryRecord | undefined;
      if (record !== undefined) {
        const { at } = record.latest;
        slain = {
          count: record.count,
          date: localDate(at, timeZone),
        };
      }
      const isLocked = monster.circle > circle;
      let mastery: number | undefined;
      if (!isLocked || slain !== undefined) {
        mastery = Math.min(MASTERY_SLAYINGS, slain?.count ?? 0);
      }
      return { monster, locked: isLocked, slayings: slain, mastery };
    }),
  };
}

export { bestiaryOf };
