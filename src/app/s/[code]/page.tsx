import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import type { JSX } from "react";
import type { User } from "@/domain/features/accounts/user.ts";
import { SKIRMISH_CODE, type SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { signInPath } from "@/server/features/accounts/local-path.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { readSkirmishPins } from "@/server/features/pins/widget-pin-reads.ts";
import {
  isInFight,
  readSkirmish,
  readSkirmishFor,
} from "@/server/features/skirmishes/skirmish-reads.ts";
import { TIMER_MODE_PARAM } from "@/shared/constants/timer.ts";
import { skirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { isTimerFocus } from "@/shared/features/timer/timer-path.ts";
import { InlineMonsterArt } from "@/web/features/fights/inline-monster-art.tsx";
import { JoinSkirmish } from "@/web/features/skirmishes/join-skirmish.tsx";
import { MissingSkirmish } from "@/web/features/skirmishes/missing-skirmish.tsx";
import { OwnFight } from "@/web/features/skirmishes/own-fight.tsx";
import { SkirmishEnd } from "@/web/features/skirmishes/skirmish-end.tsx";
import { SkirmishStream } from "@/web/features/skirmishes/skirmish-stream.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("fights.heading"));
}

async function VisitorSkirmish({
  code,
  isStream,
}: {
  readonly code: SkirmishCode;
  readonly isStream: boolean;
}): Promise<JSX.Element> {
  const view = await readSkirmish(code);
  if (view === undefined) {
    return <MissingSkirmish />;
  }
  if (isStream) {
    return (
      <>
        <InlineMonsterArt monster={view.monster.id} />
        <SkirmishStream host={(await headers()).get("host") ?? ""} initial={view} />
      </>
    );
  }
  if (view.outcome !== undefined) {
    return <SkirmishEnd view={view} viewer={undefined} />;
  }
  return (
    <JoinSkirmish
      entry={{ kind: "signed-out", signIn: signInPath(skirmishPath(code)) }}
      initial={view}
    />
  );
}

async function UserSkirmish({
  user,
  code,
}: {
  readonly user: Pick<User, "id" | "timeZone">;
  readonly code: SkirmishCode;
}): Promise<JSX.Element> {
  const [skirmish, activity] = await Promise.all([
    readSkirmishFor(user.id, code),
    readActivityNow(user.id),
  ]);
  if (skirmish === undefined) {
    return <MissingSkirmish />;
  }
  if (isInFight(skirmish)) {
    const [home, pins] = await Promise.all([readHome(user.id), readSkirmishPins(user.id)]);
    return (
      <OwnFight
        activity={activity}
        home={home}
        pins={pins}
        skirmish={skirmish}
        timeZone={user.timeZone}
      />
    );
  }
  const { view, viewer } = skirmish;
  if (view.outcome === undefined && viewer.standing === "stranger") {
    return (
      <JoinSkirmish
        entry={{ kind: "signed-in", needsHealing: activity.health === 0 }}
        initial={view}
      />
    );
  }
  return <SkirmishEnd view={view} viewer={viewer} />;
}

export default async function Page({
  params,
  searchParams,
}: PageProps<"/s/[code]">): Promise<JSX.Element> {
  const [{ code: written }, query] = await Promise.all([params, searchParams]);
  const code = SKIRMISH_CODE.safeParse(written).data;
  if (code === undefined) {
    return <MissingSkirmish />;
  }
  // Everyone in a skirmish changes it, so its reads aren't kept between requests.
  await connection();
  const isStream = isTimerFocus(query[TIMER_MODE_PARAM]);
  const user = isStream ? undefined : await currentUser();
  return user === undefined ? (
    <VisitorSkirmish code={code} isStream={isStream} />
  ) : (
    <UserSkirmish code={code} user={user} />
  );
}
