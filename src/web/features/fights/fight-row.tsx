import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { FIGHT_PATH } from "@/shared/constants/routes.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";
import { HealthMeter } from "@/web/features/health/health-meter.tsx";
import { VitalLabel, VitalValue } from "@/web/features/health/vital-rows.tsx";
import { formatAmount } from "@/web/shared/utils/count.ts";

/** The monster's hit points, as a row of `VitalRows`. Its name leads to the whole fight. */
function FightRow({
  fight: { monster, hitPointsLeft },
}: {
  readonly fight: Pick<SkirmishInProgress, "monster" | "hitPointsLeft">;
}): JSX.Element {
  const t = useTranslations();
  return (
    <>
      <VitalLabel>
        {/* The drawing is wider than an icon, but takes the same room. */}
        <span className="-mx-0.5 size-5 shrink-0 text-health">
          <MonsterArt monster={monster} />
        </span>
        <TextLink className="inline-flex min-h-6 items-center" href={FIGHT_PATH}>
          {t("fights.current")}
        </TextLink>
      </VitalLabel>
      <HealthMeter
        aria-label={t("fights.meter", { monster: monster.name })}
        max={monster.hitPoints}
        min={0}
        value={hitPointsLeft}
      />
      <VitalValue>
        <strong className="text-health">{formatAmount(hitPointsLeft)}</strong>{" "}
        <span className="text-muted">{t("fights.outOf", { total: monster.hitPoints })}</span>
      </VitalValue>
    </>
  );
}

export { FightRow };
