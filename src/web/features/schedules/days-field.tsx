"use client";

import { type JSX, useState } from "react";
import { ScheduleFields } from "@/web/features/schedules/schedule-fields.tsx";

/** The days of an essay, in a form that sends them as "1,3,5". */
function DaysField({ days }: { readonly days: readonly number[] }): JSX.Element {
  const [schedule, setSchedule] = useState({ days });
  return (
    <div className="grid gap-2">
      <input name="days" type="hidden" value={schedule.days.join()} />
      <ScheduleFields
        kind="essay"
        schedule={schedule}
        onChange={(changed): void => {
          setSchedule({ days: changed.days });
        }}
      />
    </div>
  );
}

export { DaysField };
