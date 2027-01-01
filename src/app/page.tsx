import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { inboxTasks } from "@/rules/features/inbox/inbox.ts";
import { tasksConsistency } from "@/rules/features/streaks/consistency.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { readSkirmishInProgress } from "@/server/features/skirmishes/skirmish-reads.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { FightCard } from "@/web/features/fights/fight-card.tsx";
import { Vitals } from "@/web/features/health/vitals.tsx";
import { HomePins } from "@/web/features/home/home-pins.tsx";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import { InboxTasks, UnsnoozeTasks } from "@/web/features/inbox/inbox-tasks.tsx";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";
import { RecurringTasks } from "@/web/features/streaks/recurring-tasks.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("home.heading"));
}

export default async function HomePage(): Promise<JSX.Element> {
  const t = await getTranslations();
  const user = await requireUser();
  const [
    activity,
    { pins, streaks, taskYears, oneOffs, snoozes, usualPlaces, taskPassages, moveGrimoires },
  ] = await Promise.all([readActivityNow(user.id), readHome(user.id)]);
  const { skirmish } = activity;
  const fight =
    skirmish?.isFighting === true ? await readSkirmishInProgress(user.id, skirmish.id) : undefined;
  const finished =
    skirmish?.result === undefined ? undefined : { ...skirmish, result: skirmish.result };
  const inbox = inboxTasks({ streaks, oneOffs, snoozes, usualPlaces });
  return (
    <PageWorkspace>
      <InboxTasks tasks={inbox}>
        <HomePins
          savedPins={pins}
          widgets={{
            vitals: {
              body: <Vitals experience={activity.experience} health={activity.health} />,
              detail: t("health.circle", {
                circle: activity.experience.circle,
              }),
            },
            fight: {
              body: (
                <FightCard
                  view={{
                    fight,
                    finished,
                    needsHealing: fight === undefined && activity.health === 0,
                  }}
                />
              ),
              detail: fight?.monster.name ?? t("home.noFight"),
            },
            recurring: {
              body: <RecurringTasks grimoires={streaks} taskPassages={taskPassages} />,
              detail: t("taskWords.taskCount", {
                count: streaks.flatMap(({ tasks }) => tasks).length,
              }),
            },
            consistency: {
              body: <ConsistencyMonitor tasks={tasksConsistency(streaks, taskYears)} />,
              detail: undefined,
            },
            inbox: {
              body: <HomeInbox moveGrimoires={moveGrimoires} />,
              detail: <UnsnoozeTasks />,
            },
          }}
        />
      </InboxTasks>
    </PageWorkspace>
  );
}
