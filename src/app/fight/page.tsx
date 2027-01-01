import type { Metadata } from "next";
import { connection } from "next/server";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { readSkirmishPins } from "@/server/features/pins/widget-pin-reads.ts";
import { isInFight, readSkirmishFor } from "@/server/features/skirmishes/skirmish-reads.ts";
import { FightChoices } from "@/web/features/fights/fight-choices.tsx";
import { OwnFight } from "@/web/features/skirmishes/own-fight.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("fights.heading"));
}

/** Shows the fight that the user is in, or how the last one ended and what to fight next. */
export default async function Page(): Promise<JSX.Element> {
  const user = await requireUser();
  // Everyone in a fight changes it, so its reads aren't kept between requests.
  await connection();
  const activity = await readActivityNow(user.id);
  const { skirmish: last, health } = activity;
  const skirmish = last && (await readSkirmishFor(user.id, last.code));
  if (skirmish !== undefined && isInFight(skirmish)) {
    const [home, pins] = await Promise.all([readHome(user.id), readSkirmishPins(user.id)]);
    return <OwnFight activity={activity} home={home} pins={pins} skirmish={skirmish} />;
  }
  // Other fighters may be waiting, so only a new fight waits for the goals' review.
  await requireReviewedUser();
  return (
    <FightChoices
      lastFight={skirmish && { view: skirmish.view, own: { viewer: skirmish.viewer, health } }}
      needsHealing={health === 0}
    />
  );
}
