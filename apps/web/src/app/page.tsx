import type { Metadata } from "next";
import type { JSX } from "react";
import { FightCard } from "@/client/features/fights/fight-card.tsx";
import { HomeActivityTasks } from "@/client/features/home/home-activity-tasks.tsx";
import { StreakTable } from "@/client/features/home/streak-table.tsx";
import { requireUser } from "@/server/auth/current-user.ts";
import { readTodayActivities } from "@/server/reads/activities/activity-reads.ts";
import { readActivityNow } from "@/server/reads/health/health-store.ts";
import {
  readComingUp,
  readPropheciesPassages,
} from "@/server/reads/passages/date-store.ts";
import { readStreakTaskPassages } from "@/server/reads/streaks/streak-add-store.ts";
import { readStreakGrimoires } from "@/server/reads/streaks/streak-reads.ts";
import { Vitals } from "@/server/views/health/vitals.tsx";
import { ComingUp } from "@/server/views/home/coming-up.tsx";
import { HomePlaces } from "@/server/views/home/home-places.tsx";
import { HEALTH_COPY } from "@/shared/presentation/copy/health.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { fightView } from "@/shared/presentation/fights/fight-view.ts";
import { SectionRule } from "@/shared/presentation/section-rule.tsx";
import { Card } from "@/shared/presentation/ui/card.tsx";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import {
  PageWorkspace,
  WorkspaceContent,
} from "@/shared/presentation/ui/page-workspace.tsx";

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
