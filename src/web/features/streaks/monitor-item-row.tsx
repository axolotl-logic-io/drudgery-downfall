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

// On a narrow monitor, an item has two lines: its name with its average, and then its seven days.
const MONITOR_ROW =
  "grid grid-cols-consistency items-center @max-consistency:grid-cols-streak-compact";
const MONITOR_NAME = "text-start font-normal @max-consistency:col-span-4";
const MONITOR_DAY = "@max-consistency:row-start-2";
const MONITOR_AVERAGE =
  "ps-4 text-start @max-consistency:col-span-3 @max-consistency:col-start-5 @max-consistency:row-start-1 @max-consistency:ps-2 @max-consistency:text-end";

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
    <tr className={mergeClasses(MONITOR_ROW, "border-t border-line-row")}>
      <th className={mergeClasses(MONITOR_NAME, "flex gap-2 py-2 wrap-anywhere")} scope="row">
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
          className={mergeClasses(MONITOR_DAY, "grid place-items-center @max-consistency:pb-2")}
          key={label}
        >
          <ShareCircle label={label} share={share} />
        </td>
      ))}
      <td className={mergeClasses(MONITOR_AVERAGE, "py-2")}>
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

export { MONITOR_AVERAGE, MONITOR_DAY, MONITOR_NAME, MONITOR_ROW, MonitorItemRow };
