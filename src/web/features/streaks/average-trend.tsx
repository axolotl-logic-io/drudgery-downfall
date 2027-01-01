import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { ItemAverage } from "@/domain/features/streaks/consistency.ts";
import { Icon } from "@/web/base/icon.tsx";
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
      className="h-8 w-24 shrink-0 stroke-primary"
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

/** How a rolling average moved, as a line and as the difference between its ends. */
function AverageTrend({
  average: { change, line },
}: {
  readonly average: ItemAverage;
}): JSX.Element | undefined {
  if (change === undefined) {
    return undefined;
  }
  return (
    <>
      <AverageLine line={line} />
      <AverageChange change={change} />
    </>
  );
}

export { AverageTrend };
