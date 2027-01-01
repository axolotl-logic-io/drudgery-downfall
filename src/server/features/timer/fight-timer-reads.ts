import type { FightTimer } from "@/domain/features/timer/current-timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { systemNowMs } from "@/shared/clock.ts";

/**
 * Finds the timer of the live fight that someone is in now. Time and other
 * people's hits can end the fight, so the cached timer doesn't have this.
 */
async function readFightTimer(user: UserId): Promise<FightTimer> {
  const readAt = systemNowMs();
  const { skirmish } = await readActivityNow(user);
  return {
    schedule: (skirmish?.isFighting === true && skirmish.schedule) || null,
    readAt,
  };
}

export { readFightTimer };
