import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Activity } from "@/domain/features/health/health.ts";
import { FIGHT_PATH } from "@/shared/constants/routes.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { FightGauge } from "@/web/features/fights/fight-gauge.tsx";
import { HealthGauge } from "@/web/features/health/health-gauge.tsx";
import { PotionRows } from "@/web/features/potions/potion-rows.tsx";

interface ConditionProps {
  readonly activity: Pick<Activity, "health" | "potions">;
  /** The fight that the user is in. */
  readonly fight: SkirmishInProgress | undefined;
}

/** How the user and the monster are doing, and the potions that the user has. */
function Condition({ activity: { health, potions }, fight }: ConditionProps): JSX.Element {
  const t = useTranslations();
  return (
    <section
      aria-label={t("home.widgets.vitals.name")}
      className="flex flex-col gap-2 @home-columns:gap-5"
    >
      <div className="flex flex-wrap gap-3">
        <HealthGauge health={health} />
        {fight === undefined ? (
          <div className="grid min-w-0 flex-1 basis-32 place-items-center text-center @home-columns:basis-0">
            <TextLink className="inline-flex min-h-target items-center" href={FIGHT_PATH}>
              {t("fights.choose")}
            </TextLink>
          </div>
        ) : (
          <FightGauge fight={fight} />
        )}
      </div>
      <PotionRows health={health} potions={potions} />
    </section>
  );
}

export type { ConditionProps };
export { Condition };
