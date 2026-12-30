import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { TaskConsistency } from "@/domain/features/streaks/consistency.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";
import { EmptyText } from "@/web/base/form-message.tsx";
import { ConsistencySection } from "@/web/features/streaks/consistency-section.tsx";
import { ShareKey } from "@/web/features/streaks/share-circle.tsx";

function ConsistencyMonitor({
  tasks,
}: {
  readonly tasks: readonly TaskConsistency[];
}): JSX.Element {
  const t = useTranslations();
  if (tasks.length === 0) {
    return (
      <div className="py-2 ps-3">
        <EmptyText>
          {t("consistency.noTasks", {
            widget: t("home.widgets.recurring.name"),
          })}
        </EmptyText>
      </div>
    );
  }
  return (
    <div className="@container">
      {CADENCES.map((cadence) => (
        <ConsistencySection cadence={cadence} key={cadence} tasks={tasks} />
      ))}
      <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-muted">
        <span className="flex items-center gap-2">
          {t("consistency.never")}
          <ShareKey />
          {t("consistency.everyTime")}
        </span>
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="w-4 shrink-0 border-t-2 border-primary"
          />
          {t("consistency.lineKey")}
        </span>
      </div>
    </div>
  );
}

export { ConsistencyMonitor };
