import type { Metadata } from "next";
import type { JSX } from "react";
import {
  readActivityChoices,
  readActivitySchedule,
} from "@/activities/activity-store.ts";
import { requireUser } from "@/auth/current-user.ts";
import { ActivityEditor } from "@/components/activities/activity-editor.tsx";
import { PageWorkspace } from "@/components/ui/page-workspace.tsx";
import { activityColor } from "@/shared/contracts/activities.ts";
import { ACTIVITIES_COPY } from "@/ui/copy/activities.ts";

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
