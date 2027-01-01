import type { Activity } from "@/domain/features/health/health.ts";
import type { Translate } from "@/i18n/translate.ts";
import { Vitals } from "@/web/features/health/vitals.tsx";
import type { Widget } from "@/web/features/pins/widget-pins.tsx";

/** The same widget on Home and on the Fight page. */
function vitalsWidget(
  t: Translate,
  { experience, health, potions }: Pick<Activity, "experience" | "health" | "potions">,
): Widget {
  return {
    name: t("home.widgets.vitals.name"),
    type: t("home.widgets.vitals.type"),
    shows: t("home.widgets.vitals.shows"),
    icon: "heart",
    body: <Vitals experience={experience} health={health} potions={potions} />,
    detail: t("health.circle", { circle: experience.circle }),
  };
}

export { vitalsWidget };
