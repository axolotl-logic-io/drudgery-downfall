import type { Metadata } from "next";
import type { JSX } from "react";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { FightCard } from "@/components/features/fights/fight-card.tsx";
import { fightView } from "@/components/features/fights/fight-view.ts";
import { Vitals } from "@/components/features/health/vitals.tsx";
import { HomePins } from "@/components/features/home/home-pins.tsx";
import { HomeSchedules } from "@/components/features/home/home-schedules.tsx";
import type { HomeWidgetView } from "@/components/features/home/home-widget-view.ts";
import { todayPassages } from "@/components/features/schedules/today-passages.ts";
import { StreakTable } from "@/components/features/streaks/streak-table.tsx";
import { HEALTH_COPY } from "@/copy/features/health/health.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { readScheduledPassages } from "@/server/features/schedules/schedule-reads.ts";

// One cadence's Home widget: its streak table and when its streaks start.
function streaks(
  cadence: Cadence,
  grimoires: readonly StreakGrimoire[],
  taskPassages: StreakTaskPassages,
): HomeWidgetView {
  return {
    body: (
      <StreakTable
        cadence={cadence}
        grimoires={grimoires}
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
  const [activity, schedules, home] = await Promise.all([
    readActivityNow(user.id),
    readScheduledPassages(user.id),
    readHome(user.id, user.timeZone),
  ]);
  const { pins, streaks: grimoires, taskPassages, today } = home;
  const scheduled = todayPassages(schedules, home);
  const fight = fightView(activity);
  return (
    <PageWorkspace>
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
            body: <HomeSchedules passages={scheduled} date={today} />,
            detail: HOME_COPY.scheduleCount(scheduled.length),
          },
          daily: streaks("daily", grimoires, taskPassages),
          weekly: streaks("weekly", grimoires, taskPassages),
          monthly: streaks("monthly", grimoires, taskPassages),
        }}
      />
    </PageWorkspace>
  );
}
