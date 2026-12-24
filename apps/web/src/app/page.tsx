import type { Metadata } from "next";
import type { JSX } from "react";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { FightCard } from "@/components/features/fights/fight-card.tsx";
import { fightView } from "@/components/features/fights/fight-view.ts";
import { Vitals } from "@/components/features/health/vitals.tsx";
import { HomePins } from "@/components/features/home/home-pins.tsx";
import { HomeSchedules } from "@/components/features/home/home-schedules.tsx";
import { todayPassages } from "@/components/features/schedules/today-passages.ts";
import { RecurringTasks } from "@/components/features/streaks/recurring-tasks.tsx";
import { HEALTH_COPY } from "@/copy/features/health/health.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { readScheduledPassages } from "@/server/features/schedules/schedule-reads.ts";

export const metadata: Metadata = { title: HOME_COPY.title };

// Home, where a signed-in user lands. Its header links to Grimoires, Timer
// and Badlands (home-places.tsx). The page shows the Home widgets the user
// pins: their health and experience, their Fight card, the passages
// scheduled today, and their recurring tasks.
export default async function HomePage(): Promise<JSX.Element> {
  const user = await requireUser();
  const [activity, schedules, home] = await Promise.all([
    readActivityNow(user.id),
    readScheduledPassages(user.id),
    readHome(user.id, user.timeZone),
  ]);
  const { pins, streaks, taskPassages, today } = home;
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
          recurring: {
            body: (
              <RecurringTasks grimoires={streaks} taskPassages={taskPassages} />
            ),
            detail: HOME_COPY.recurringCount(
              streaks.flatMap(({ tasks }) => tasks).length,
            ),
          },
        }}
      />
    </PageWorkspace>
  );
}
