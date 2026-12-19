import type { Metadata } from "next";
import type { JSX } from "react";
import { ActivityEditor } from "@/client/features/activities/activity-editor.tsx";
import { requireUser } from "@/server/auth/current-user.ts";
import {
  readActivityChoices,
  readActivitySchedule,
} from "@/server/reads/activities/activity-reads.ts";
import { PageNotFound } from "@/server/views/site/page-not-found.tsx";
import { ACTIVITIES_COPY } from "@/shared/presentation/copy/activities.ts";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";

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
