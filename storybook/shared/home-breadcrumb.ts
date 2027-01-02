import { t } from "#tests/shared/site-text.ts";
import { HOME_PATH } from "@/shared/constants/routes.ts";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";

const HOME: Breadcrumb = { label: t("home.heading"), href: HOME_PATH };

export { HOME };
