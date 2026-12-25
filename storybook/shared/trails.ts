import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import { GRIMOIRES_PATH, HOME_PATH } from "@/constants/shared/routes.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { THESIS_ID } from "./passages.ts";

// The links that lead to a page of the Thesis grimoire, as the site's header
// shows them.
const THESIS_TRAIL: readonly Breadcrumb[] = [
  { label: HOME_COPY.heading, href: HOME_PATH },
  { label: GRIMOIRES_PAGE_COPY.name, href: GRIMOIRES_PATH },
  { label: "Thesis", href: grimoirePath(THESIS_ID) },
];

export { THESIS_TRAIL };
