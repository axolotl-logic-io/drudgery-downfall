import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import type { TaskConsistency } from "@/domain/features/streaks/consistency.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";
import { datesUpTo } from "@/shared/local-date.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { AverageCell } from "@/web/features/streaks/average-cell.tsx";
import { ShareCircle } from "@/web/features/streaks/share-circle.tsx";
import { longWeekdayOf, weekdayOf } from "@/web/shared/utils/calendar-days.ts";

const ROW =
  "grid grid-cols-consistency items-center @max-consistency:grid-cols-consistency-compact";

const ANY_SUNDAY = "2026-01-04";
const WEEK = datesUpTo(ANY_SUNDAY, DAYS_PER_WEEK).map((date) => ({
  short: weekdayOf(date),
  long: longWeekdayOf(date),
}));

function ConsistencyRow({
  task,
}: {
  readonly task: TaskConsistency;
}): JSX.Element {
  const t = useTranslations();
  const { cadence, grimoire, text, weekdays } = task;
  return (
    <tr
      className={mergeClasses(
        ROW,
        "border-line-row border-t @max-consistency:py-2",
      )}
    >
      <th
        className="py-2 text-start font-normal wrap-anywhere @max-consistency:col-span-7 @max-consistency:pt-0"
        scope="row"
      >
        {text}
        <span className="block text-xs text-muted">
          <TextLink href={grimoirePath(grimoire.id)}>{grimoire.name}</TextLink>
        </span>
      </th>
      {WEEK.map(({ long }, place) => {
        const share = weekdays[place] ?? { done: 0, of: 0 };
        return (
          <td
            className="grid place-items-center @max-consistency:row-start-2 @max-consistency:px-0.5"
            key={long}
          >
            <ShareCircle
              label={t(`consistency.${cadence}.circle`, {
                task: text,
                weekday: long,
                done: share.done,
                of: share.of,
              })}
              share={share}
            />
          </td>
        );
      })}
      <td className="ps-6 @max-consistency:col-start-8 @max-consistency:row-span-2 @max-consistency:row-start-1 @max-consistency:ps-2 @max-consistency:text-end">
        <AverageCell task={task} />
      </td>
    </tr>
  );
}

function ConsistencySection({
  cadence,
  tasks,
}: {
  readonly cadence: Cadence;
  readonly tasks: readonly TaskConsistency[];
}): JSX.Element | null {
  const t = useTranslations();
  const shown = tasks.filter((task) => task.cadence === cadence);
  if (shown.length === 0) {
    return null;
  }
  return (
    <table
      aria-label={t(`cadence.${cadence}.heading`)}
      className="flex w-full flex-col border-t border-line pt-1 first:border-t-0 first:pt-0"
    >
      <thead className="flex flex-col">
        <tr className={mergeClasses(ROW, "text-xs text-muted")}>
          <th
            className="flex flex-col py-1 text-start text-base @max-consistency:col-span-full @max-consistency:flex-row @max-consistency:items-baseline @max-consistency:gap-x-2 @max-consistency:pb-0"
            scope="col"
          >
            <span className="font-semibold text-foreground">
              {t(`cadence.${cadence}.label`)}
            </span>
            <span className="text-xs font-normal">
              {t(`consistency.${cadence}.shares`)}
            </span>
          </th>
          {WEEK.map(({ short, long }) => (
            <th
              className="self-end py-1 text-center font-normal"
              key={long}
              scope="col"
            >
              <span className="@max-consistency:sr-only">{short}</span>
              <span
                aria-hidden="true"
                className="hidden @max-consistency:inline"
              >
                {short.slice(0, 1)}
              </span>
            </th>
          ))}
          <th
            className="self-end py-1 ps-6 text-start font-normal @max-consistency:ps-2 @max-consistency:text-end"
            scope="col"
          >
            {t.rich(`consistency.${cadence}.average`, {
              period: (text: ReactNode) => (
                <span className="@max-consistency:block">{text}</span>
              ),
            })}
          </th>
        </tr>
      </thead>
      <tbody className="flex flex-col">
        {shown.map((task) => (
          <ConsistencyRow
            key={`${task.grimoire.id}-${task.number}`}
            task={task}
          />
        ))}
      </tbody>
    </table>
  );
}

export { ConsistencySection };
