import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { goalSummaries } from "@/rules/features/home/goal-summaries.ts";
import { habitGoals } from "@/rules/features/home/home-items.ts";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import { goalsConsistency } from "@/rules/features/streaks/consistency.ts";
import { requireReviewedUser } from "@/server/features/goals/reviewed-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { readSkirmishInProgress } from "@/server/features/skirmishes/skirmish-reads.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { FightCard } from "@/web/features/fights/fight-card.tsx";
import { GoalsWidget } from "@/web/features/goals/goals-widget.tsx";
import { Vitals } from "@/web/features/health/vitals.tsx";
import { HomePins } from "@/web/features/home/home-pins.tsx";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import { InboxCount, InboxItems } from "@/web/features/inbox/inbox-items.tsx";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";
import { HabitsWidget } from "@/web/features/streaks/habits-widget.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("home.heading"));
}

export default async function HomePage(): Promise<JSX.Element> {
  const t = await getTranslations();
  const user = await requireReviewedUser();
  const [activity, home] = await Promise.all([readActivityNow(user.id), readHome(user.id)]);
  const { pins, taskPassages, moveGoals } = home;
  const { skirmish } = activity;
  const fight =
    skirmish?.isFighting === true ? await readSkirmishInProgress(user.id, skirmish.id) : undefined;
  const finished =
    skirmish?.result === undefined ? undefined : { ...skirmish, result: skirmish.result };
  const habits = habitGoals(home);
  return (
    <PageWorkspace>
      <InboxItems items={inboxItems(home)}>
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
            goals: {
              body: <GoalsWidget goals={goalSummaries(home)} />,
              detail: undefined,
            },
            recurring: {
              body: <HabitsWidget goals={habits} taskPassages={taskPassages} />,
              detail: t("habitWords.taskCount", {
                count: habits.flatMap((goal) => goal.habits).length,
              }),
            },
            consistency: {
              body: <ConsistencyMonitor goals={goalsConsistency(home)} />,
              detail: undefined,
            },
            inbox: {
              body: <HomeInbox moveGoals={moveGoals} />,
              detail: <InboxCount />,
            },
          }}
        />
      </InboxItems>
    </PageWorkspace>
  );
}
