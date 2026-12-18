import type { Metadata } from "next";
import type { JSX } from "react";
import { readActivitySchedule } from "@/activities/activity-store.ts";
import { requireUser } from "@/auth/current-user.ts";
import { ActivitySchedule } from "@/components/activities/activity-schedule.tsx";
import { PageWorkspace } from "@/components/ui/page-workspace.tsx";
import { ACTIVITIES_COPY } from "@/ui/copy/activities.ts";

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
