import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import type { ItemConsistency } from "@/domain/features/streaks/consistency.ts";
import { AVERAGES } from "@/shared/constants/consistency.ts";
import { formatTenths } from "@/web/shared/utils/count.ts";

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
    });
  }
  return text === undefined ? undefined : <span className="block text-xs text-muted">{text}</span>;
}

/** How often someone does an item, with their aim or how much they did. */
function AverageCell({ item }: { readonly item: ItemConsistency }): JSX.Element {
  const t = useTranslations();
  const { unit, average } = item.average;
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
    <span className="block">
      <span className="whitespace-nowrap tabular-nums">
        {t.rich(`consistency.rate.${unit}`, {
          average: formatTenths(average),
          often: (text: ReactNode) => <strong>{text}</strong>,
          unit: (text: ReactNode) => <span className="text-xs text-muted">{text}</span>,
        })}
      </span>
      <AverageDetail item={item} />
    </span>
  );
}

export { AverageCell };
