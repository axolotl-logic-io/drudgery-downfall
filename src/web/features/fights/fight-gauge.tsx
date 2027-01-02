import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { FIGHT_PATH } from "@/shared/constants/routes.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { MonsterMeter } from "@/web/features/fights/monster-meter.tsx";
import { Gauge } from "@/web/features/health/gauge.tsx";
import { formatAmount } from "@/web/shared/utils/count.ts";

/** The monster's hit points on Home. Its label leads to the whole fight. */
function FightGauge({
  fight: { monster, hitPointsLeft },
}: {
  readonly fight: Pick<SkirmishInProgress, "monster" | "hitPointsLeft">;
}): JSX.Element {
  const t = useTranslations();
  return (
    <Gauge
      amount={formatAmount(hitPointsLeft)}
      label={
        <TextLink className="inline-flex min-h-6 items-center" href={FIGHT_PATH}>
          {t("fights.current")}
        </TextLink>
      }
      shape={<MonsterMeter hitPointsLeft={hitPointsLeft} monster={monster} />}
      total={t("fights.outOf", { total: monster.hitPoints })}
    />
  );
}

export { FightGauge };
