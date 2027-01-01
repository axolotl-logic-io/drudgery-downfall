import { t } from "#tests/shared/site-text.ts";
import { GOALS_PATH, HOME_PATH } from "@/shared/constants/routes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";
import { THESIS_ID } from "./passages.ts";

const THESIS_TRAIL: readonly Breadcrumb[] = [
  { label: t("home.heading"), href: HOME_PATH },
  { label: t("goalsPage.name"), href: GOALS_PATH },
  { label: "Thesis", href: goalPath(THESIS_ID) },
];

export { THESIS_TRAIL };
