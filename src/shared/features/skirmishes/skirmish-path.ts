import type { Route } from "next";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import type { SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import type { FightMode } from "@/shared/constants/fights.ts";
import { FIGHT_PATH, SKIRMISHES_PATH } from "@/shared/constants/routes.ts";
import { TIMER_MODE_PARAM } from "@/shared/constants/timer.ts";
import { TIMER_ONLY_VALUE } from "@/shared/features/timer/timer-path.ts";

/** The moment of the first log line to send, in milliseconds. */
const LOG_SINCE_PARAM = "since";

function skirmishPath(code: SkirmishCode): Route {
  return `${SKIRMISHES_PATH}/${code}`;
}

/** Shows the skirmish to a stream, without the site's header. */
function skirmishStreamPath(code: SkirmishCode): Route {
  return `${SKIRMISHES_PATH}/${code}?${TIMER_MODE_PARAM}=${TIMER_ONLY_VALUE}`;
}

/**
 * Where a page asks for the skirmish as it stands now. A page that has the start of the log asks
 * only for the lines since a moment.
 */
function skirmishDataPath(code: SkirmishCode, since?: number): string {
  const path = `/api/skirmishes/${code}`;
  return since === undefined ? path : `${path}?${LOG_SINCE_PARAM}=${since}`;
}

/** Where someone picks a monster to fight. */
function fightModePath(mode: FightMode): Route {
  return `${FIGHT_PATH}/${mode}`;
}

function startFightPath(mode: FightMode, monster: MonsterId): Route {
  return `${FIGHT_PATH}/${mode}/${monster}`;
}

export {
  fightModePath,
  LOG_SINCE_PARAM,
  skirmishDataPath,
  skirmishPath,
  skirmishStreamPath,
  startFightPath,
};
