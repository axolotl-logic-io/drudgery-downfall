import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import { POTIONS } from "@/data/features/potions/potions.ts";
import type { PotionCounts } from "@/domain/features/potions/potions.ts";
import { totalPrice } from "@/rules/features/potions/potions.ts";
import { Button } from "@/web/base/button.tsx";
import { Card } from "@/web/base/card.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

const AMOUNT_ROW = "flex justify-between gap-4 py-1";

function PotionPurchase({
  counts,
  gold,
  busy,
  onBuy,
}: {
  readonly counts: PotionCounts;
  readonly gold: number;
  readonly busy: boolean;
  readonly onBuy: () => void;
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const total = totalPrice(counts);
  const isTooExpensive = total > gold;
  return (
    <Card aria-labelledby={headingId} className="flex flex-col gap-3 p-4">
      <Heading className="text-primary" id={headingId} size="section">
        {t("store.purchase")}
      </Heading>
      <dl className="tabular-nums">
        {POTIONS.map(({ kind, price }) => (
          <div className={AMOUNT_ROW} key={kind}>
            <dt>{t("store.line", { potion: t(`potions.names.${kind}`), count: counts[kind] })}</dt>
            <dd>{formatCount(price * counts[kind])}</dd>
          </div>
        ))}
        <div className={`${AMOUNT_ROW} mt-2 border-t border-line-soft pt-3 font-semibold`}>
          <dt>{t("store.total")}</dt>
          <dd className="text-experience">{t("potions.gold", { gold: total })}</dd>
        </div>
        {!isTooExpensive && (
          <div className={`${AMOUNT_ROW} text-muted`}>
            <dt>{t("store.goldAfter")}</dt>
            <dd>{t("potions.gold", { gold: gold - total })}</dd>
          </div>
        )}
      </dl>
      {isTooExpensive && <p role="status">{t("store.tooExpensive")}</p>}
      <Button busy={busy} disabled={total === 0 || isTooExpensive} onClick={onBuy}>
        {t("store.buy")}
      </Button>
    </Card>
  );
}

export { PotionPurchase };
