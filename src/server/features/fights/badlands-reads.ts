import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import type { BadlandsView } from "@/shared/features/fights/badlands-view.ts";
import { skirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";

/** Lets someone choose a fight, or takes them to the one that they are in. */
async function enterBadlands(): Promise<BadlandsView> {
  const user = await requireUser();
  // Everyone in a fight changes it, so its reads aren't kept between requests.
  await connection();
  const { bestiary, skirmish, badlandsFightWork, health } = await readActivityNow(user.id);
  if (skirmish?.isFighting === true) {
    redirect(skirmishPath(skirmish.code));
  }
  return {
    monsters: bestiary.filter(({ locked }) => !locked),
    lockedCircles: bestiary.filter(({ locked }) => locked).map(({ monster }) => monster.circle),
    work: badlandsFightWork,
    needsHealing: health === 0,
  };
}

export { enterBadlands };
