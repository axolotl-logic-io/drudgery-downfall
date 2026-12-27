import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { PageWorkspace } from "@/client/base/page-workspace.tsx";
import { FightCard } from "@/client/features/fights/fight-card.tsx";
import { fightView } from "@/client/features/fights/fight-view.ts";
import { Vitals } from "@/client/features/health/vitals.tsx";
import { HomePins } from "@/client/features/home/home-pins.tsx";
import { HomeInbox } from "@/client/features/inbox/home-inbox.tsx";
import { RecurringTasks } from "@/client/features/streaks/recurring-tasks.tsx";
import { awakeTasks, inboxTasks } from "@/rules/features/inbox/inbox.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("home.heading") }) };
}

export default async function HomePage(): Promise<JSX.Element> {
  const t = await getTranslations();
  const user = await requireUser();
  const [
    activity,
    { pins, streaks, oneOffs, snoozes, order, taskPassages, moveGrimoires },
  ] = await Promise.all([readActivityNow(user.id), readHome(user.id)]);
  const fight = fightView(activity);
  const inbox = inboxTasks({ streaks, oneOffs, snoozes, order });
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
            detail: t("health.circle", { circle: activity.experience.circle }),
          },
          fight: {
            body: <FightCard view={fight} />,
            detail: fight.fight?.monster.name ?? t("home.noFight"),
          },
          recurring: {
            body: (
              <RecurringTasks
                grimoires={streaks}
                order={order}
                taskPassages={taskPassages}
              />
            ),
            detail: t("taskWords.taskCount", {
              count: streaks.flatMap(({ tasks }) => tasks).length,
            }),
          },
          inbox: {
            body: <HomeInbox tasks={inbox} moveGrimoires={moveGrimoires} />,
            detail: t("taskWords.taskCount", {
              count: awakeTasks(inbox).length,
            }),
          },
        }}
      />
    </PageWorkspace>
  );
}
