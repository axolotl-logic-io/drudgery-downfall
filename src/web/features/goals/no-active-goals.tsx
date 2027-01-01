import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { GOALS_PATH, NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { TextLink } from "@/web/base/typography.tsx";

/** Tells someone without an active goal where to get one. */
function NoActiveGoals(): JSX.Element {
  const t = useTranslations();
  return (
    <>
      {t.rich("home.noGoals", {
        goals: (chunks) => <TextLink href={GOALS_PATH}>{chunks}</TextLink>,
        showHidden: t("goalsPage.showHidden"),
        start: (chunks) => <TextLink href={NEW_GOAL_PATH}>{chunks}</TextLink>,
      })}
    </>
  );
}

export { NoActiveGoals };
