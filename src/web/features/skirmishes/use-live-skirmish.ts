import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";
import type { FighterId } from "@/domain/features/skirmishes/skirmish.ts";
import { linesSince, recentSince } from "@/rules/features/skirmishes/battle-log.ts";
import { roundAt } from "@/rules/features/skirmishes/skirmish-state.ts";
import { skirmishDataPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import type { SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { useShownTime, useTimerNow } from "@/web/features/timer/use-timer-now.ts";
import { usePolledJson } from "@/web/shared/use-polled-json.ts";

const SKIRMISH_SYNC_INTERVAL_MS = 5000;

// The site wrote this answer, so only an answer of another kind is refused.
const RECEIVED = z.custom<SkirmishView>(
  (data) => z.looseObject({ readAt: z.number() }).safeParse(data).success,
);

/** Follows a skirmish until it ends. Its log has the lines since a moment, or only the last ones. */
function useLiveSkirmish(initial: SkirmishView, since?: number): SkirmishView {
  const [received, setReceived] = useState(initial);
  const view = received.readAt >= initial.readAt ? received : initial;
  usePolledJson(
    view.outcome === undefined ? skirmishDataPath(view.code, since) : undefined,
    (data) => {
      const update = RECEIVED.safeParse(data).data;
      if (update !== undefined) {
        setReceived((previous) => (previous.readAt > update.readAt ? previous : update));
      }
    },
    SKIRMISH_SYNC_INTERVAL_MS,
  );
  return view;
}

/**
 * Follows a skirmish, and asks for the page again once it has something else to show. The page came
 * with the whole log, so each answer has only the last lines, which go after the ones before them.
 */
function useOwnSkirmish(initial: SkirmishView, fighter?: FighterId): SkirmishView {
  const router = useRouter();
  const since = recentSince(initial.log);
  const view = useLiveSkirmish(initial, since);
  const isAbsent = fighter !== undefined && !view.fighters.some(({ id }) => id === fighter);
  const isOver = view.outcome !== undefined || isAbsent;
  useEffect(() => {
    if (isOver) {
      router.refresh();
    }
  }, [isOver, router]);
  const older = initial.log.filter(({ at }) => at < since);
  return { ...view, log: [...older, ...linesSince(view.log, since)] };
}

type SkirmishRound = NonNullable<ReturnType<typeof useTimerNow>>["phase"] & {
  readonly round: number;
};

/** The phase and the round of a live fight by this device's clock, which moves on between answers. */
function useSkirmishRound({
  schedule,
  readAt,
}: Pick<SkirmishView, "schedule" | "readAt">): SkirmishRound | undefined {
  const time = useShownTime(schedule, useTimerNow(schedule), readAt);
  return (
    schedule &&
    time && {
      ...time.phase,
      round: roundAt({ ...schedule, startedAt: new Date(schedule.startMs) }, new Date(time.now)),
    }
  );
}

export { useLiveSkirmish, useOwnSkirmish, useSkirmishRound };
