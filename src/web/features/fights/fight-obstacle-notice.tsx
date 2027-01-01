import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { FIGHT_PATH } from "@/shared/constants/routes.ts";
import type { FightObstacle } from "@/shared/features/fights/fight-choices-view.ts";
import { Notice } from "@/web/base/form-message.tsx";
import { TextLink } from "@/web/base/typography.tsx";
import { NoHealthNotice } from "@/web/features/fights/no-health-notice.tsx";

/** Says what keeps the reader from starting a fight, and where to go about it. */
function FightObstacleNotice({ obstacle }: { readonly obstacle: FightObstacle }): JSX.Element {
  const t = useTranslations();
  if (obstacle === "no-health") {
    return <NoHealthNotice />;
  }
  return (
    <Notice>
      {t("skirmish.refused.busy")} <TextLink href={FIGHT_PATH}>{t("skirmish.return")}</TextLink>
    </Notice>
  );
}

export { FightObstacleNotice };
