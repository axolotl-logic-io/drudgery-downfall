import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";
import { AimCount } from "@/web/features/schedules/aim-count.tsx";
import { daysText } from "@/web/features/schedules/schedule-text.ts";

/** Shows how close a habit is to its aim, or the days that another item is for. */
function ScheduleBadge({
  task,
  inline = false,
}: {
  readonly task: Task;
  readonly inline?: boolean;
}): JSX.Element | undefined {
  const t = useTranslations();
  const { recurring, days } = task;
  if (recurring) {
    return <AimCount habit={task} layout={inline ? "row" : "fit"} />;
  }
  if (days.length === 0 || days.length === DAYS_PER_WEEK) {
    return undefined;
  }
  return <span className="shrink-0 text-xs text-muted">{daysText(t, days)}</span>;
}

export { ScheduleBadge };
