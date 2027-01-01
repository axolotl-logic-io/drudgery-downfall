import type { Route } from "next";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import type { SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import type { FightMode } from "@/shared/constants/fights.ts";
import { BADLANDS_PATH, SKIRMISHES_PATH } from "@/shared/constants/routes.ts";
import { TIMER_MODE_PARAM } from "@/shared/constants/timer.ts";
import { TIMER_ONLY_VALUE } from "@/shared/features/timer/timer-path.ts";

function skirmishPath(code: SkirmishCode): Route {
  return `${SKIRMISHES_PATH}/${code}`;
}

/** Shows the skirmish to a stream, without the site's header. */
function skirmishStreamPath(code: SkirmishCode): Route {
  return `${SKIRMISHES_PATH}/${code}?${TIMER_MODE_PARAM}=${TIMER_ONLY_VALUE}`;
}

/** Where a page asks for the skirmish as it stands now. */
function skirmishDataPath(code: SkirmishCode): string {
  return `/api/skirmishes/${code}`;
}

/** Where someone picks a monster to fight. */
function fightModePath(mode: FightMode): Route {
  return `${BADLANDS_PATH}/${mode}`;
}

function startFightPath(mode: FightMode, monster: MonsterId): Route {
  return `${BADLANDS_PATH}/${mode}/${monster}`;
}

export { fightModePath, skirmishDataPath, skirmishPath, skirmishStreamPath, startFightPath };
