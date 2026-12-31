import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { CardBody } from "@/web/base/card.tsx";
import { FIGHT_HEADING_CLASSES, FIGHT_LABEL_CLASSES } from "@/web/features/fights/fight-classes.ts";
import { FightPortrait } from "@/web/features/fights/fight-portrait.tsx";
import { FightHitPoints, FightStatSheet } from "@/web/features/fights/fight-stats.tsx";

function SkirmishMonster({
  view: { monster, hitPointsLeft },
}: {
  readonly view: Pick<SkirmishView, "monster" | "hitPointsLeft">;
}): JSX.Element {
  const t = useTranslations();
  return (
    <div className="@container min-w-0 flex-1">
      <div className="grid h-full grid-cols-row-leading overflow-hidden rounded-b-box">
        <FightPortrait monster={monster} variant="sheet" />
        <CardBody>
          <h4 className={FIGHT_HEADING_CLASSES}>{monster.name}</h4>
          <p className={FIGHT_LABEL_CLASSES}>{t("health.circle", { circle: monster.circle })}</p>
          <div className="mt-2">
            <FightHitPoints hitPointsLeft={hitPointsLeft} monster={monster} />
          </div>
          <FightStatSheet monster={monster} />
        </CardBody>
      </div>
    </div>
  );
}

export { SkirmishMonster };
