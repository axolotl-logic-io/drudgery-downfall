import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import type { Activity } from "@/domain/features/health/health.ts";
import { SKIRMISH_CODE, type SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { inboxTasks } from "@/rules/features/inbox/inbox.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { signInPath } from "@/server/features/accounts/local-path.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { readSkirmishPins } from "@/server/features/pins/widget-pin-reads.ts";
import {
  type OwnSkirmish,
  readSkirmish,
  readSkirmishFor,
} from "@/server/features/skirmishes/skirmish-reads.ts";
import { TIMER_MODE_PARAM } from "@/shared/constants/timer.ts";
import { skirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { isTimerFocus } from "@/shared/features/timer/timer-path.ts";
import { ProblemPanel } from "@/web/base/problem-panel.tsx";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import { InboxTasks, UnsnoozeTasks } from "@/web/features/inbox/inbox-tasks.tsx";
import { JoinSkirmish } from "@/web/features/skirmishes/join-skirmish.tsx";
import { LiveSkirmish } from "@/web/features/skirmishes/live-skirmish.tsx";
import { SkirmishEnd } from "@/web/features/skirmishes/skirmish-end.tsx";
import { SkirmishStream } from "@/web/features/skirmishes/skirmish-stream.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("skirmish.heading"));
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

async function FighterSkirmish({
  user,
  skirmish: { view, viewer },
  activity,
}: {
  readonly user: UserId;
  readonly skirmish: OwnSkirmish;
  readonly activity: Activity;
}): Promise<JSX.Element> {
  const t = await getTranslations();
  const [{ streaks, oneOffs, snoozes, usualPlaces, moveGrimoires }, pins] = await Promise.all([
    readHome(user),
    readSkirmishPins(user),
  ]);
  return (
    <InboxTasks tasks={inboxTasks({ streaks, oneOffs, snoozes, usualPlaces })}>
      <LiveSkirmish
        activity={{ health: activity.health, potions: activity.potions }}
        initial={view}
        savedPins={pins}
        tasks={{
          body: (
            <>
              <HomeInbox moveGrimoires={moveGrimoires} />
              {activity.fight !== undefined && (
                <p className="pt-2.5 text-sm text-muted">
                  {t("skirmish.alsoHits", { monster: activity.fight.monster.name })}
                </p>
              )}
            </>
          ),
          detail: <UnsnoozeTasks />,
        }}
        viewer={viewer}
      />
    </InboxTasks>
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
  const { view, viewer } = skirmish;
  const isUnderWay = view.outcome === undefined;
  if (isUnderWay && viewer.standing === "stranger") {
    return (
      <JoinSkirmish
        entry={{ kind: "signed-in", needsHealing: activity.health === 0 }}
        initial={view}
      />
    );
  }
  if (isUnderWay && viewer.standing === "fighting") {
    return <FighterSkirmish activity={activity} skirmish={skirmish} user={user} />;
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
