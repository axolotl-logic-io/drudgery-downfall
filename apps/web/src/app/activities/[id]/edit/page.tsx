import type { Metadata } from "next";
import type { JSX } from "react";
import {
  readActivityChoices,
  readActivitySchedule,
} from "@/activities/activity-store.ts";
import { requireUser } from "@/auth/current-user.ts";
import { ActivityEditor } from "@/components/activities/activity-editor.tsx";
import { PageNotFound } from "@/components/ui/page-not-found.tsx";
import { PageWorkspace } from "@/components/ui/page-workspace.tsx";
import { ACTIVITIES_COPY } from "@/ui/copy/activities.ts";

export const metadata: Metadata = { title: ACTIVITIES_COPY.editTitle };

export default async function EditActivityPage({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>;
}): Promise<JSX.Element> {
  const [{ id }, user] = await Promise.all([params, requireUser()]);
  const [schedule, choices] = await Promise.all([
    readActivitySchedule(user.id, user.timeZone),
    readActivityChoices(user.id),
  ]);
  const activity = schedule.activities.find((item) => item.id === id);
  if (activity === undefined) {
    return <PageNotFound message={ACTIVITIES_COPY.notFound} />;
  }
  return (
    <PageWorkspace className="mx-auto w-full max-w-3xl">
      <ActivityEditor
        today={schedule.today}
        activity={activity}
        choices={choices}
        nextColor={activity.color}
      />
    </PageWorkspace>
  );
}
