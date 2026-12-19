import type { ComponentProps, JSX } from "react";
import { ActivityEditor } from "@/client/features/activities/activity-editor.tsx";
import { ActivitySchedule } from "@/client/features/activities/activity-schedule.tsx";
import type { Activity } from "@/shared/contracts/activities.ts";

const SUNDAY = "2026-12-20";

const CHOICES = [
  {
    id: "passage-1",
    name: "Essay draft",
    grimoire: "Writing desk",
    tasks: [{ id: "task-1", text: "Outline the next section" }],
  },
] as const;

const MONDAY_INDEX = 1;

const ACTIVITY: Activity = {
  id: "activity-1",
  name: "Writing block",
  start: "2026-12-20",
  end: "2026-12-26",
  days: [0, MONDAY_INDEX],
  color: 0,
  passageIds: ["passage-1"],
  taskIds: ["task-1"],
};
function activityEditorFixture(
  choices: ComponentProps<typeof ActivityEditor>["choices"] = CHOICES,
): JSX.Element {
  return (
    <ActivityEditor
      today={SUNDAY}
      activity={undefined}
      choices={choices}
      nextColor={0}
    />
  );
}

function activityScheduleFixture(
  activities: readonly Activity[] = [ACTIVITY],
): JSX.Element {
  return <ActivitySchedule today={SUNDAY} activities={activities} />;
}

export {
  ACTIVITY,
  activityEditorFixture,
  activityScheduleFixture,
  MONDAY_INDEX,
};
