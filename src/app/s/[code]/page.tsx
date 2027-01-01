import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { SKIRMISH_CODE, type SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { signInPath } from "@/server/features/accounts/local-path.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import {
  isInFight,
  readSkirmish,
  readSkirmishFor,
} from "@/server/features/skirmishes/skirmish-reads.ts";
import { TIMER_MODE_PARAM } from "@/shared/constants/timer.ts";
import { skirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { isTimerFocus } from "@/shared/features/timer/timer-path.ts";
import { ProblemPanel } from "@/web/base/problem-panel.tsx";
import { JoinSkirmish } from "@/web/features/skirmishes/join-skirmish.tsx";
import { OwnFight } from "@/web/features/skirmishes/own-fight.tsx";
import { SkirmishEnd } from "@/web/features/skirmishes/skirmish-end.tsx";
import { SkirmishStream } from "@/web/features/skirmishes/skirmish-stream.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("fights.heading"));
}

async function MissingSkirmish(): Promise<JSX.Element> {
  const t = await getTranslations();
  return (
    <ProblemPanel as="h2" heading={t("skirmish.missingHeading")} message={t("skirmish.missing")} />
  );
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
    return <SkirmishStream initial={view} />;
  }
  if (view.outcome !== undefined) {
    return <SkirmishEnd own={undefined} view={view} />;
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
  readonly user: UserId;
  readonly code: SkirmishCode;
}): Promise<JSX.Element> {
  const [skirmish, activity] = await Promise.all([
    readSkirmishFor(user, code),
    readActivityNow(user),
  ]);
  if (skirmish === undefined) {
    return <MissingSkirmish />;
  }
  if (isInFight(skirmish)) {
    return <OwnFight activity={activity} skirmish={skirmish} user={user} />;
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
  return <SkirmishEnd own={{ viewer, health: activity.health }} view={view} />;
}

export default async function SkirmishPage({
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
    <UserSkirmish code={code} user={user.id} />
  );
}
