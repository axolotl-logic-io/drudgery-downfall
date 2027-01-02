import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";
import { EmptyingShape } from "@/web/features/health/emptying-shape.tsx";

/** The monster's hit points, as its drawing that empties. */
function MonsterMeter({
  monster,
  hitPointsLeft,
}: Pick<SkirmishInProgress, "monster" | "hitPointsLeft">): JSX.Element {
  const t = useTranslations();
  return (
    <EmptyingShape
      emptyShape={
        <div className="size-full opacity-22">
          <MonsterArt monster={monster} />
        </div>
      }
      fullShape={<MonsterArt monster={monster} />}
      max={monster.hitPoints}
      name={t("fights.meter", { monster: monster.name })}
      value={hitPointsLeft}
    />
  );
}

export { MonsterMeter };
