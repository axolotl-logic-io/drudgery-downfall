import type { RecordedEvent, SkirmishGains } from "@/domain/features/health/health.ts";
import {
  isWithin,
  type SkirmishRun,
  stayEnd,
  wonAt,
} from "@/rules/features/health/skirmish-run.ts";

/**
 * Adds up the gold that the user's work earned during their stays in a fight.
 * The day that the work was for doesn't matter.
 */
function skirmishGains(run: SkirmishRun, events: readonly RecordedEvent[]): SkirmishGains {
  const { id, monster, stays } = run.skirmish;
  const ended = stays.map((stay) => ({
    stay,
    endedAt: (stay.result ?? stayEnd(run, stay))?.endedAt,
  }));
  let earned = 0;
  for (const { gold, recordedAt } of events) {
    const isInFight = ended.some(
      ({ stay, endedAt }) =>
        isWithin(stay, recordedAt) && (endedAt === undefined || recordedAt <= endedAt),
    );
    if (isInFight) {
      earned += gold;
    }
  }
  const prize = wonAt(run) === undefined ? undefined : monster.prize;
  return { skirmishId: id, prize, total: earned + (prize ?? 0) };
}

export { skirmishGains };
