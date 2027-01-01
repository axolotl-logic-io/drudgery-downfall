import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import type { ItemConsistency } from "@/domain/features/streaks/consistency.ts";
import { AVERAGES } from "@/shared/constants/consistency.ts";
import { Icon } from "@/web/base/icon.tsx";
import { formatTally } from "@/web/features/tallies/amount.ts";
import { formatTenths } from "@/web/shared/utils/count.ts";

const LINE_WIDTH = 116;
const LINE_HEIGHT = 26;
const LINE_INSET = 3;

function linePath(line: readonly number[]): string {
  return line
    .map((share, place) => {
      const x = LINE_INSET + (place * LINE_WIDTH) / (line.length - 1);
      const y = LINE_INSET + (1 - share) * LINE_HEIGHT;
      return `${place === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function AverageLine({ line }: { readonly line: readonly number[] }): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      className="h-8 w-24 shrink-0 stroke-primary @max-consistency:w-27"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 122 32"
    >
      <path d={linePath(line)} />
    </svg>
  );
}

function AverageChange({ change }: { readonly change: number }): JSX.Element {
  const t = useTranslations();
  const amount = formatTenths(Math.abs(change));
  let text = t("consistency.noChange");
  let arrow: JSX.Element | undefined;
  if (change > 0) {
    text = t("consistency.up", { amount });
    arrow = <Icon name="arrow-up" tone="heal" />;
  } else if (change < 0) {
    text = t("consistency.down", { amount });
    arrow = <Icon name="arrow-down" tone="muted" />;
  }
  return (
    <span className="flex items-center gap-1 text-sm whitespace-nowrap">
      {arrow}
      {text}
    </span>
  );
}

/** Says under the average what someone aims for, or how much they did. */
function AverageDetail({
  item: { kind, aim, total },
}: {
  readonly item: ItemConsistency;
}): JSX.Element | undefined {
  const t = useTranslations();
  let text: string | undefined;
  if (aim !== undefined) {
    const period = t(`schedule.per.${aim.cadence}`);
    text = t("consistency.aim", { times: aim.times, period });
  } else if (total !== undefined && kind !== "habit" && kind !== "task") {
    text = t(`consistency.total.${kind}`, {
      count: Number(total),
      total: kind === "tally" ? formatTally(total) : total,
    });
  }
  return text === undefined ? undefined : <span className="block text-xs text-muted">{text}</span>;
}

function AverageCell({ item }: { readonly item: ItemConsistency }): JSX.Element {
  const t = useTranslations();
  const { unit, average, change, line } = item.average;
  if (average === undefined) {
    return (
      <span className="block">
        <span className="block text-xs text-muted">
          {t("consistency.tooNew", { count: AVERAGES[unit].smooth })}
        </span>
        <AverageDetail item={item} />
      </span>
    );
  }
  return (
    <span className="flex items-center gap-3 @max-consistency:flex-col @max-consistency:items-end @max-consistency:gap-1">
      <span className="w-28 @max-consistency:w-auto">
        <span className="whitespace-nowrap tabular-nums">
          {t.rich(`consistency.rate.${unit}`, {
            average: formatTenths(average),
            often: (text: ReactNode) => <strong>{text}</strong>,
            unit: (text: ReactNode) => <span className="text-xs text-muted">{text}</span>,
          })}
        </span>
        <AverageDetail item={item} />
      </span>
      {change !== undefined && (
        <>
          <AverageLine line={line} />
          <AverageChange change={change} />
        </>
      )}
    </span>
  );
}

export { AverageCell };
