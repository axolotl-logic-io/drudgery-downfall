import type { Metadata } from "next";
import type { JSX } from "react";
import { ActivitySchedule } from "@/client/features/activities/activity-schedule.tsx";
import { requireUser } from "@/server/auth/current-user.ts";
import { readActivitySchedule } from "@/server/reads/activities/activity-reads.ts";
import { ACTIVITIES_COPY } from "@/shared/presentation/copy/activities.ts";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";

export const metadata: Metadata = { title: ACTIVITIES_COPY.title };

export default async function ActivitySchedulePage(): Promise<JSX.Element> {
  const user = await requireUser();
  const schedule = await readActivitySchedule(user.id, user.timeZone);
  return (
    <PageWorkspace className="mx-auto w-full max-w-3xl">
      <ActivitySchedule {...schedule} />
    </PageWorkspace>
  );
}
