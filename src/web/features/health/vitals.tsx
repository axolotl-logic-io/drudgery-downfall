import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { Activity } from "@/domain/features/health/health.ts";
import { Icon } from "@/web/base/icon.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { CircleProgress } from "@/web/features/experience/circle-progress.tsx";
import { HealthRow } from "@/web/features/health/health-row.tsx";
import { VitalLabel, VitalRows, VitalValue } from "@/web/features/health/vital-rows.tsx";
import { OwnPotions } from "@/web/features/potions/own-potions.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

/** The reader's health, their experience, and the potions that they can use here. */
function Vitals({
  health,
  experience,
  potions,
}: Pick<Activity, "experience" | "health" | "potions">): JSX.Element {
  const t = useTranslations();
  return (
    <Stack gap={3}>
      <VitalRows>
        <HealthRow health={health} />
        <VitalLabel>
          <Icon name="sparkle" tone="experience" />
          {t("health.circle", { circle: experience.circle })}
        </VitalLabel>
        <CircleProgress experience={experience} />
        <VitalValue>
          <strong className="text-experience">{formatCount(experience.experience)}</strong>{" "}
          <span className="text-muted">{t("health.experienceUnit")}</span>
        </VitalValue>
      </VitalRows>
      <OwnPotions health={health} potions={potions} />
    </Stack>
  );
}

export { Vitals };
