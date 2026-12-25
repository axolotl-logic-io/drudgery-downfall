import { t } from "#tests/shared/site-text.ts";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import { GRIMOIRES_PATH, HOME_PATH } from "@/constants/shared/routes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { THESIS_ID } from "./passages.ts";

const THESIS_TRAIL: readonly Breadcrumb[] = [
  { label: t("home.heading"), href: HOME_PATH },
  { label: t("grimoiresPage.name"), href: GRIMOIRES_PATH },
  { label: "Thesis", href: grimoirePath(THESIS_ID) },
];

export { THESIS_TRAIL };
