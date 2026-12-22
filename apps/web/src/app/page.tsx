import type { Metadata } from "next";
import type { JSX } from "react";
import { FightCard } from "@/components/features/fights/fight-card.tsx";
import { fightView } from "@/components/features/fights/fight-view.ts";
import { Vitals } from "@/components/features/health/vitals.tsx";
import { HomePins } from "@/components/features/home/home-pins.tsx";
import { HomeSchedules } from "@/components/features/home/home-schedules.tsx";
import type { HomeWidgetView } from "@/components/features/home/home-widget-view.ts";
import { StreakTable } from "@/components/features/home/streak-table.tsx";
import {
  PageWorkspace,
  WorkspaceContent,
} from "@/components/ui/page-workspace.tsx";
import { CADENCE_COPY } from "@/copy/cadence.ts";
import { HEALTH_COPY } from "@/copy/health.ts";
import { HOME_COPY } from "@/copy/home.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { readActivityNow } from "@/server/reads/health/health-store.ts";
import { readHomePins } from "@/server/reads/home/home-pin-reads.ts";
import { readTodaySchedules } from "@/server/reads/schedules/schedule-reads.ts";
import { readStreakTaskPassages } from "@/server/reads/streaks/streak-add-store.ts";
import { readStreakGrimoires } from "@/server/reads/streaks/streak-reads.ts";
import type { StreakGrimoire } from "@/shared/domain/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/shared/domain/streaks/streak-task-passages.ts";
import type { Cadence } from "@/shared/domain/streaks/streaks.ts";

// One cadence's Home widget: its streak table and when its streaks start.
function streaks(
  cadence: Cadence,
  quests: readonly StreakGrimoire[],
  taskPassages: StreakTaskPassages,
): HomeWidgetView {
  return {
    body: (
      <StreakTable
        cadence={cadence}
        quests={quests}
        taskPassages={taskPassages}
      />
    ),
    detail: CADENCE_COPY.words(cadence).starts,
  };
}

export const metadata: Metadata = { title: HOME_COPY.title };

// Home, where a signed-in user lands. Its header links to Grimoires, Timer
// and Badlands (home-places.tsx). The page shows the Home widgets the user
// pins: their health and experience, their Fight card, the passages
// scheduled today, and recurring tasks of each cadence.
export default async function HomePage(): Promise<JSX.Element> {
  const user = await requireUser();
  const [activity, quests, taskPassages, today, pins] = await Promise.all([
    readActivityNow(user.id),
    readStreakGrimoires(user.id),
    readStreakTaskPassages(user.id),
    readTodaySchedules(user.id, user.timeZone),
    readHomePins(user.id),
  ]);
  const fight = fightView(activity);
  return (
    <PageWorkspace>
      <WorkspaceContent spacing="gap-6">
        <HomePins
          savedPins={pins}
          widgets={{
            vitals: {
              body: (
                <Vitals
                  experience={activity.experience}
                  health={activity.health}
                />
              ),
              detail: HEALTH_COPY.circle(activity.experience.circle),
            },
            fight: {
              body: <FightCard view={fight} />,
              detail: fight.fight?.monster.name ?? HOME_COPY.noFight,
            },
            activities: {
              body: (
                <HomeSchedules passages={today.passages} date={today.today} />
              ),
              detail: HOME_COPY.scheduleCount(today.passages.length),
            },
            daily: streaks("daily", quests, taskPassages),
            weekly: streaks("weekly", quests, taskPassages),
            monthly: streaks("monthly", quests, taskPassages),
          }}
        />
      </WorkspaceContent>
    </PageWorkspace>
  );
}
