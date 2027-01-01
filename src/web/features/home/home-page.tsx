import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Activity } from "@/domain/features/health/health.ts";
import { goalSummaries } from "@/rules/features/home/goal-summaries.ts";
import { habitGoals } from "@/rules/features/home/home-items.ts";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import { goalsConsistency } from "@/rules/features/streaks/consistency.ts";
import type { Home } from "@/server/features/home/home-reads.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { FightCard } from "@/web/features/fights/fight-card.tsx";
import { GoalsWidget } from "@/web/features/goals/goals-widget.tsx";
import { Vitals } from "@/web/features/health/vitals.tsx";
import { HomePins } from "@/web/features/home/home-pins.tsx";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import { InboxCount, InboxItems } from "@/web/features/inbox/inbox-items.tsx";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";
import { HabitsWidget } from "@/web/features/streaks/habits-widget.tsx";

function HomePage({
  activity,
  fight,
  home,
}: {
  readonly activity: Pick<Activity, "experience" | "health" | "skirmish">;
  /** The fight that the user is in. */
  readonly fight: SkirmishInProgress | undefined;
  readonly home: Home;
}): JSX.Element {
  const t = useTranslations();
  const { pins, taskPassages, moveGoals } = home;
  const { skirmish } = activity;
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

export { HomePage };
