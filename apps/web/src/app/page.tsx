import type { Metadata } from "next";
import type { JSX } from "react";
import { FightCard } from "@/client/features/fights/fight-card.tsx";
import { HomePins } from "@/client/features/home/home-pins.tsx";
import { HomeSchedules } from "@/client/features/home/home-schedules.tsx";
import { StreakTable } from "@/client/features/home/streak-table.tsx";
import { requireUser } from "@/server/auth/current-user.ts";
import { readActivityNow } from "@/server/reads/health/health-store.ts";
import { readHomePins } from "@/server/reads/home/home-pin-reads.ts";
import {
  readComingUp,
  readDatePassages,
} from "@/server/reads/passages/date-store.ts";
import { readTodaySchedules } from "@/server/reads/schedules/schedule-reads.ts";
import { readStreakTaskPassages } from "@/server/reads/streaks/streak-add-store.ts";
import { readStreakGrimoires } from "@/server/reads/streaks/streak-reads.ts";
import { Vitals } from "@/server/views/health/vitals.tsx";
import { ComingUp } from "@/server/views/home/coming-up.tsx";
import type { StreakGrimoire } from "@/shared/contracts/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/shared/contracts/streaks/streak-task-passages.ts";
import type { Cadence } from "@/shared/domain/streaks/streaks.ts";
import { HEALTH_COPY } from "@/shared/presentation/copy/health.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { fightView } from "@/shared/presentation/fights/fight-view.ts";
import type { HomeSectionView } from "@/shared/presentation/home/home-section-view.ts";
import {
  PageWorkspace,
  WorkspaceContent,
} from "@/shared/presentation/ui/page-workspace.tsx";

// One cadence's Home section: its streak table and how many recurring
// tasks it has.
function streaks(
  cadence: Cadence,
  quests: readonly StreakGrimoire[],
  taskPassages: StreakTaskPassages,
): HomeSectionView {
  const count = quests.flatMap(({ tasks }) =>
    tasks.filter((task) => task.cadence === cadence),
  ).length;
  return {
    body: (
      <StreakTable
        cadence={cadence}
        quests={quests}
        taskPassages={taskPassages}
      />
    ),
    size: PASSAGES_COPY.itemCount(count),
  };
}

export const metadata: Metadata = { title: HOME_COPY.title };

// Home, where a signed-in user lands. Its header links to Grimoires, Timer
// and Badlands (home-places.tsx). The page shows the Home sections the user
// pins: their health and experience, their Fight card, the passages
// scheduled today, recurring tasks of each cadence, and Coming Up dated tasks
// across their Active grimoires.
export default async function HomePage(): Promise<JSX.Element> {
  const user = await requireUser();
  const [activity, quests, taskPassages, dates, datePassages, today, pins] =
    await Promise.all([
      readActivityNow(user.id),
      readStreakGrimoires(user.id),
      readStreakTaskPassages(user.id),
      readComingUp(user.id),
      readDatePassages(user.id),
      readTodaySchedules(user.id, user.timeZone),
      readHomePins(user.id),
    ]);
  const fight = fightView(activity);
  return (
    <PageWorkspace>
      <WorkspaceContent spacing="gap-6">
        <HomePins
          savedPins={pins}
          sections={{
            vitals: {
              body: (
                <Vitals
                  experience={activity.experience}
                  health={activity.health}
                />
              ),
              size: HEALTH_COPY.circle(activity.experience.circle),
            },
            fight: {
              body: <FightCard view={fight} />,
              size: fight.fight?.monster.name ?? HOME_COPY.noFight,
            },
            activities: {
              body: (
                <HomeSchedules passages={today.passages} date={today.today} />
              ),
              size: HOME_COPY.scheduleCount(today.passages.length),
            },
            daily: streaks("daily", quests, taskPassages),
            weekly: streaks("weekly", quests, taskPassages),
            monthly: streaks("monthly", quests, taskPassages),
            "coming-up": {
              body: <ComingUp dates={dates} passages={datePassages} />,
              size: PASSAGES_COPY.itemCount(dates.length),
            },
          }}
        />
      </WorkspaceContent>
    </PageWorkspace>
  );
}
