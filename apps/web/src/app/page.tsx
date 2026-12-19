import type { Metadata } from "next";
import type { JSX } from "react";
import { requireUser } from "@/auth/current-user.ts";
import { ComingUp } from "@/components/coming-up.tsx";
import { FightCard } from "@/components/fight-card.tsx";
import { Vitals } from "@/components/health/vitals.tsx";
import { HomePins } from "@/components/home-pins.tsx";
import { HomePlaces } from "@/components/home-places.tsx";
import { StreakTable } from "@/components/streak-table.tsx";
import { FolioDivider } from "@/components/ui/folio-divider.tsx";
import {
  PageWorkspace,
  WorkspaceContent,
} from "@/components/ui/page-workspace.tsx";
import { fightView } from "@/fights/fight-view.ts";
import { readActivityNow } from "@/health/health-store.ts";
import { readHomePins } from "@/home/home-pin-store.ts";
import type { HomeSectionView } from "@/home/home-pins.ts";
import { readComingUp, readDateLists } from "@/lists/date-store.ts";
import {
  readStreakTaskLists,
  type StreakTaskLists,
} from "@/streaks/streak-add-store.ts";
import { readStreakQuests, type StreakQuest } from "@/streaks/streak-store.ts";
import type { Cadence } from "@/streaks/streaks.ts";
import { HEALTH_COPY } from "@/ui/copy/health.ts";
import { HOME_COPY } from "@/ui/copy/home.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";

// One cadence's Home section: its streak table and how many recurring
// tasks it has.
function streaks(
  cadence: Cadence,
  quests: readonly StreakQuest[],
  taskLists: StreakTaskLists,
): HomeSectionView {
  const count = quests.flatMap(({ tasks }) =>
    tasks.filter((task) => task.cadence === cadence),
  ).length;
  return {
    body: (
      <StreakTable cadence={cadence} quests={quests} taskLists={taskLists} />
    ),
    size: LISTS_COPY.itemCount("task", count),
  };
}

export const metadata: Metadata = { title: HOME_COPY.title };

// Home, where a signed-in user lands: a ribbon of links to Quests, the
// Timer and the Badlands, then the Home sections they pin: their health and
// experience, their Fight card, recurring tasks of each cadence and dates
// across their Active quests, each with a row that adds to a chosen list.
export default async function HomePage(): Promise<JSX.Element> {
  const user = await requireUser();
  const [activity, quests, taskLists, dates, dateLists, pins] =
    await Promise.all([
      readActivityNow(user.id),
      readStreakQuests(user.id),
      readStreakTaskLists(user.id),
      readComingUp(user.id),
      readDateLists(user.id),
      readHomePins(user.id),
    ]);
  const fight = fightView(activity);
  return (
    <PageWorkspace>
      <WorkspaceContent spacing="gap-6">
        <div className="flex flex-col">
          <HomePlaces />
          <FolioDivider />
        </div>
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
              body: <FightCard onHome={true} view={fight} />,
              size: fight.fight?.monster.name ?? HOME_COPY.noFight,
            },
            daily: streaks("daily", quests, taskLists),
            weekly: streaks("weekly", quests, taskLists),
            monthly: streaks("monthly", quests, taskLists),
            "coming-up": {
              body: <ComingUp dates={dates} lists={dateLists} />,
              size: LISTS_COPY.itemCount("date", dates.length),
            },
          }}
        />
      </WorkspaceContent>
    </PageWorkspace>
  );
}
