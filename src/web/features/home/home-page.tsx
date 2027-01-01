import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Activity } from "@/domain/features/health/health.ts";
import type { HomeWidget } from "@/domain/features/home/home-pins.ts";
import { goalSummaries } from "@/rules/features/home/goal-summaries.ts";
import { habitGoals } from "@/rules/features/home/home-items.ts";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import { goalsConsistency } from "@/rules/features/streaks/consistency.ts";
import type { Home } from "@/server/features/home/home-reads.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { FightCard } from "@/web/features/fights/fight-card.tsx";
import { GoalsWidget } from "@/web/features/goals/goals-widget.tsx";
import { vitalsWidget } from "@/web/features/health/vitals-widget.tsx";
import { HomePins } from "@/web/features/home/home-pins.tsx";
import { InboxItems } from "@/web/features/inbox/inbox-items.tsx";
import { inboxWidget } from "@/web/features/inbox/inbox-widget.tsx";
import type { Widget } from "@/web/features/pins/widget-pins.tsx";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";
import { HabitsWidget } from "@/web/features/streaks/habits-widget.tsx";

function HomePage({
  activity,
  fight,
  home,
}: {
  readonly activity: Pick<Activity, "experience" | "health" | "potions" | "skirmish">;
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
  function wordsOf(
    id: Exclude<HomeWidget, "inbox" | "vitals">,
  ): Pick<Widget, "name" | "shows" | "type"> {
    return {
      name: t(`home.widgets.${id}.name`),
      type: t(`home.widgets.${id}.type`),
      shows: t(`home.widgets.${id}.shows`),
    };
  }
  return (
    <PageWorkspace>
      <InboxItems items={inboxItems(home)}>
        <HomePins
          savedPins={pins}
          widgets={{
            vitals: vitalsWidget(t, activity),
            fight: {
              ...wordsOf("fight"),
              icon: "swords",
              isFlush: true,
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
              ...wordsOf("goals"),
              icon: "goal",
              body: <GoalsWidget goals={goalSummaries(home)} />,
            },
            recurring: {
              ...wordsOf("recurring"),
              icon: "repeat",
              body: <HabitsWidget goals={habits} taskPassages={taskPassages} />,
              detail: t("habitWords.taskCount", {
                count: habits.flatMap((goal) => goal.habits).length,
              }),
            },
            consistency: {
              ...wordsOf("consistency"),
              icon: "chart",
              body: <ConsistencyMonitor goals={goalsConsistency(home)} />,
            },
            inbox: inboxWidget(t, moveGoals),
          }}
        />
      </InboxItems>
    </PageWorkspace>
  );
}

export { HomePage };
