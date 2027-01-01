import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import type { ItemHistory } from "@/domain/features/passages/item.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { itemConsistency } from "@/rules/features/streaks/consistency.ts";
import { streakLength } from "@/rules/features/streaks/streaks.ts";
import { Card, CardBody, CardHeader } from "@/web/base/card.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { AverageCell } from "@/web/features/streaks/average-cell.tsx";
import { AverageTrend } from "@/web/features/streaks/average-trend.tsx";
import { ShareCircle } from "@/web/features/streaks/share-circle.tsx";
import { shareCircles } from "@/web/features/streaks/weekday-circles.ts";
import { weekdayName } from "@/web/shared/utils/calendar-days.ts";

/** How often and on which days someone does this habit, with its streak. */
function ItemConsistency({
  item,
  history,
  today,
}: {
  readonly item: Task;
  readonly history: ItemHistory;
  readonly today: LocalDate;
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const consistency = itemConsistency(item, history, today);
  const streak = streakLength(item, history.checkOffs, today);
  return (
    <Card aria-labelledby={headingId}>
      <CardHeader className="ps-3">
        <Heading id={headingId} size="part" className="py-1.5">
          {t("itemPage.consistency")}
        </Heading>
      </CardHeader>
      <CardBody>
        <Stack gap={3}>
          <ul className="grid max-w-72 grid-cols-7 gap-1">
            {shareCircles(t, consistency).map(({ share, label }, place) => (
              <li className="grid justify-items-center gap-1" key={label}>
                <span aria-hidden="true" className="text-xs text-muted">
                  {weekdayName(place + 1)}
                </span>
                <ShareCircle label={label} share={share} />
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-3">
            <div className="w-28">
              <AverageCell item={consistency} />
            </div>
            <AverageTrend average={consistency.average} />
          </div>
          <p className="text-sm">
            {t("itemPage.streak", {
              count: streak,
              unit: t(`schedule.streakUnit.${item.cadence}`, { count: streak }),
            })}
          </p>
        </Stack>
      </CardBody>
    </Card>
  );
}

export { ItemConsistency };
