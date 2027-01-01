import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { MonitorItem } from "@/domain/features/streaks/consistency.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { daysText } from "@/web/features/schedules/schedule-text.ts";
import { AverageCell } from "@/web/features/streaks/average-cell.tsx";
import { ShareCircle } from "@/web/features/streaks/share-circle.tsx";
import { shareCircles, taskCircles } from "@/web/features/streaks/weekday-circles.ts";

const MONITOR_ROW =
  "grid grid-cols-consistency items-center @max-consistency:grid-cols-consistency-compact";

function MonitorItemRow({
  item,
  goalId,
}: {
  readonly item: MonitorItem;
  readonly goalId: GoalId;
}): JSX.Element {
  const t = useTranslations();
  const { id, kind, name, days } = item;
  const circles = item.kind === "task" ? taskCircles(t, item) : shareCircles(t, item);
  return (
    <tr className={mergeClasses(MONITOR_ROW, "border-t border-line-row @max-consistency:py-2")}>
      <th
        className="flex gap-2 py-2 text-start font-normal wrap-anywhere @max-consistency:col-span-7 @max-consistency:pt-0"
        scope="row"
      >
        <Icon className="mt-1 shrink-0" name={`list-${kind}`} tone="primary" />
        <span className="min-w-0">
          <TextLink
            href={goalPath(goalId, id)}
            quiet={true}
            className="inline-flex min-h-6 min-w-6 items-center"
          >
            {name}
          </TextLink>
          <span className="block text-xs text-muted">
            {t("consistency.kindAndDays", {
              kind: t(`consistency.kinds.${kind}`),
              days: daysText(t, days),
            })}
          </span>
        </span>
      </th>
      {circles.map(({ share, label }) => (
        <td
          className="grid place-items-center @max-consistency:row-start-2 @max-consistency:px-0.5"
          key={label}
        >
          <ShareCircle label={label} share={share} />
        </td>
      ))}
      <td className="ps-6 @max-consistency:col-start-8 @max-consistency:row-span-2 @max-consistency:row-start-1 @max-consistency:ps-2 @max-consistency:text-end">
        {item.kind === "task" ? (
          <span className="text-sm">
            {item.doneOn === null
              ? t("consistency.notDone")
              : t.rich("consistency.doneOn", {
                  date: item.doneOn,
                  day: (chunks) => <span className="whitespace-nowrap">{chunks}</span>,
                })}
          </span>
        ) : (
          <AverageCell item={item} />
        )}
      </td>
    </tr>
  );
}

export { MONITOR_ROW, MonitorItemRow };
