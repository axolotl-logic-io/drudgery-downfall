import type { Metadata } from "next";
import type { JSX } from "react";
import { readTodayActivities } from "@/activities/activity-store.ts";
import { requireUser } from "@/auth/current-user.ts";
import { ComingUp } from "@/components/coming-up.tsx";
import { FightCard } from "@/components/fight-card.tsx";
import { Vitals } from "@/components/health/vitals.tsx";
import { HomeActivityTasks } from "@/components/home-activity-tasks.tsx";
import { HomePlaces } from "@/components/home-places.tsx";
import { SectionRule } from "@/components/section-rule.tsx";
import { StreakTable } from "@/components/streak-table.tsx";
import { Card } from "@/components/ui/card.tsx";
import { FolioDivider } from "@/components/ui/folio-divider.tsx";
import {
  PageWorkspace,
  WorkspaceContent,
} from "@/components/ui/page-workspace.tsx";
import { fightView } from "@/fights/fight-view.ts";
import { readActivityNow } from "@/health/health-store.ts";
import { readComingUp, readPropheciesPassages } from "@/passages/date-store.ts";
import { readStreakTaskPassages } from "@/streaks/streak-add-store.ts";
import { readStreakGrimoires } from "@/streaks/streak-store.ts";
import { HEALTH_COPY } from "@/ui/copy/health.ts";
import { HOME_COPY } from "@/ui/copy/home.ts";

export const metadata: Metadata = { title: HOME_COPY.title };

// Home, where a signed-in user lands: links to the Library, Timer and
// Badlands, then health, experience, a Fight card and today's
// activities, followed by recurring tasks and dates across Active grimoires.
// The cards hold the vitals, Fight card, activities, each cadence and Coming
// Up. An ornamented rule closes the cards, and quiet rules separate cadences.
export default async function HomePage(): Promise<JSX.Element> {
  const user = await requireUser();
  const [activity, quests, taskPassages, dates, propheciesPassages, today] =
    await Promise.all([
      readActivityNow(user.id),
      readStreakGrimoires(user.id),
      readStreakTaskPassages(user.id),
      readComingUp(user.id),
      readPropheciesPassages(user.id),
      readTodayActivities(user.id, user.timeZone),
    ]);
  return (
    <PageWorkspace className="mx-(--home-column-inset) lg:site-timer-panel-open:me-home-docked-inset lg:motion-safe:site-timer-panel-slides:transition-trail-panels">
      <WorkspaceContent spacing="gap-6">
        <div className="flex flex-col">
          <HomePlaces />
          <FolioDivider />
        </div>
        <section
          aria-label={HEALTH_COPY.heading}
          className="@container flex flex-col gap-3"
        >
          <Card as="div">
            <Vitals experience={activity.experience} health={activity.health} />
          </Card>
          <FightCard view={fightView(activity)} />
        </section>
        <HomeActivityTasks activities={today.activities} date={today.today} />
        <SectionRule />
        <StreakTable quests={quests} taskPassages={taskPassages} />
        <SectionRule />
        <ComingUp dates={dates} passages={propheciesPassages} />
      </WorkspaceContent>
    </PageWorkspace>
  );
}
