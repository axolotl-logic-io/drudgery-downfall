import type { Event } from "@/domain/features/experience/experience.ts";
import type { RecordedEvent, SkirmishGains } from "@/domain/features/health/health.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import {
  isWithin,
  type SkirmishRun,
  stayEnd,
  winPrize,
  wonAt,
} from "@/rules/features/health/skirmish-run.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";

/**
 * Adds up the work that the user recorded during their stays in a fight. The
 * day that the work was for doesn't matter.
 */
function skirmishGains(run: SkirmishRun, events: readonly RecordedEvent[]): SkirmishGains {
  const stays = run.skirmish.stays.map((stay) => ({
    stay,
    endedAt: (stay.result ?? stayEnd(run, stay))?.endedAt,
  }));
  const counts: Record<Event, number> = { ...NO_EVENTS };
  let goldFound = 0;
  for (const { event, gold, recordedAt } of events) {
    const isInFight = stays.some(
      ({ stay, endedAt }) =>
        isWithin(stay, recordedAt) && (endedAt === undefined || recordedAt <= endedAt),
    );
    if (isInFight) {
      counts[event] += 1;
      goldFound += gold;
    }
  }
  const prize = wonAt(run) === undefined ? undefined : winPrize(run);
  return {
    skirmishId: run.skirmish.id,
    prize,
    total: {
      experience: experienceOf(counts, prize?.experience ?? 0).experience,
      gold: goldFound + (prize?.gold ?? 0),
    },
  };
}

export { skirmishGains };
