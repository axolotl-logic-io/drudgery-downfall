import type { Metadata } from "next";
import type { JSX } from "react";
import { ActivityEditor } from "@/client/features/activities/activity-editor.tsx";
import { requireUser } from "@/server/auth/current-user.ts";
import {
  readActivityChoices,
  readActivitySchedule,
} from "@/server/reads/activities/activity-reads.ts";
import { activityColor } from "@/shared/contracts/activities.ts";
import { ACTIVITIES_COPY } from "@/shared/presentation/copy/activities.ts";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";

export default async function NewActivityPage(): Promise<JSX.Element> {
  const user = await requireUser();
  const [schedule, choices] = await Promise.all([
    readActivitySchedule(user.id, user.timeZone),
    readActivityChoices(user.id),
  ]);
  return (
    <PageWorkspace className="mx-auto w-full max-w-3xl">
      <ActivityEditor
        today={schedule.today}
        activity={undefined}
        choices={choices}
        nextColor={activityColor(schedule.activities.length)}
      />
    </PageWorkspace>
  );
}

export const metadata: Metadata = { title: ACTIVITIES_COPY.newTitle };
