import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Activity } from "@/domain/features/health/health.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { Stack } from "@/web/base/stack.tsx";
import { FightRow } from "@/web/features/fights/fight-row.tsx";
import { HealthRow } from "@/web/features/health/health-row.tsx";
import { VitalRows } from "@/web/features/health/vital-rows.tsx";
import { PotionLine } from "@/web/features/potions/potion-line.tsx";

interface ConditionProps {
  readonly activity: Pick<Activity, "health" | "potions">;
  /** The fight that the user is in. */
  readonly fight: SkirmishInProgress | undefined;
}

/** How the user is doing, straight on the page. */
function Condition({ activity: { health, potions }, fight }: ConditionProps): JSX.Element {
  const t = useTranslations();
  return (
    <Stack aria-label={t("home.widgets.vitals.name")} as="section" gap={3}>
      <VitalRows>
        <HealthRow health={health} />
        {fight !== undefined && <FightRow fight={fight} />}
      </VitalRows>
      <PotionLine health={health} potions={potions} />
    </Stack>
  );
}

export type { ConditionProps };
export { Condition };
