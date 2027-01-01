import { connection } from "next/server";
import type { Activity } from "@/domain/features/health/health.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import type {
  FightChoicesView,
  FightObstacle,
} from "@/shared/features/fights/fight-choices-view.ts";

function fightObstacle({
  skirmish,
  health,
}: Pick<Activity, "skirmish" | "health">): FightObstacle | undefined {
  if (skirmish?.isFighting === true) {
    return "fighting";
  }
  return health === 0 ? "no-health" : undefined;
}

/** Reads what the user can choose from when they start a fight. */
async function readFightChoices(): Promise<FightChoicesView> {
  const user = await requireReviewedUser();
  // Everyone in a fight changes it, so its reads aren't kept between requests.
  await connection();
  const activity = await readActivityNow(user.id);
  const { bestiary, fightWork } = activity;
  return {
    monsters: bestiary.filter(({ locked }) => !locked),
    lockedCircles: bestiary.filter(({ locked }) => locked).map(({ monster }) => monster.circle),
    work: fightWork,
    obstacle: fightObstacle(activity),
  };
}

export { readFightChoices };
