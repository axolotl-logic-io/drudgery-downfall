import type { Route } from "next";
import {
  grimoireDestination,
  type SearchParameters,
} from "@/components/features/grimoires/grimoire-destination.ts";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import {
  BADLANDS_PATH,
  CREDITS_PATH,
  GRIMOIRES_PATH,
  GRIMOIRES_SEGMENT,
  HOME_PATH,
  PROFILE_PATH,
  SETTINGS_PATH,
} from "@/constants/shared/routes.ts";
import { PROFILE_COPY } from "@/copy/features/accounts/profile.ts";
import { SETTINGS_COPY } from "@/copy/features/accounts/settings.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { CREDITS_COPY } from "@/copy/features/site/credits.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readGrimoirePage } from "@/server/features/grimoires/grimoire-page-reads.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

interface HeaderBreadcrumb extends Breadcrumb {
  readonly overview?: Grimoire;
  readonly essay?: {
    readonly address: EssayAddress;
    readonly wordGoal: number | null;
  };
}

const HOME: Breadcrumb & { readonly href: Route } = {
  label: HOME_COPY.heading,
  href: HOME_PATH,
};
const GRIMOIRES: Breadcrumb & { readonly href: Route } = {
  label: GRIMOIRES_PAGE_COPY.name,
  href: GRIMOIRES_PATH,
};
const BADLANDS: Breadcrumb & { readonly href: Route } = {
  label: FIGHTS_COPY.badlands,
  href: BADLANDS_PATH,
};
const TIMER: Breadcrumb = { label: TIMER_COPY.heading };

const ROOTS: ReadonlyMap<string, Breadcrumb & { readonly href: Route }> =
  new Map([
    ["grimoires", GRIMOIRES],
    ["badlands", BADLANDS],
    ["profile", { label: PROFILE_COPY.heading, href: PROFILE_PATH }],
    ["settings", { label: SETTINGS_COPY.heading, href: SETTINGS_PATH }],
    ["credits", { label: CREDITS_COPY.heading, href: CREDITS_PATH }],
  ]);

// The sections whose trails start at Home for a signed-in user. Profile
// and Settings stand alone.
const UNDER_HOME: ReadonlySet<Breadcrumb> = new Set([GRIMOIRES, BADLANDS]);

// The trail of a page anyone may open, signed in or not: the Credits, and
// every Timer page, which the trail names Timer alone. Any other path has
// none.
function publicBreadcrumbs(
  path: readonly string[],
): readonly HeaderBreadcrumb[] {
  if (path.length === 1 && path[0] === "credits") {
    return [{ label: CREDITS_COPY.heading }];
  }
  if (path[0] !== "timer") {
    return [];
  }
  return [TIMER];
}

// Grimoires, each grimoire, Timer and Badlands start their trail at Home.
// Profile and Settings stand alone.
// Resolve names only through the same acting-user reads as the page. Unknown
// or inaccessible destinations expose no trail. The last item is the page's heading, so it is worded as
// the page names itself. The header slot calls this on
// each matched navigation, including history restoration, rather than keeping
// page registrations in client state.
async function headerBreadcrumbs(
  user: { readonly id: UserId },
  path: readonly string[],
  query: SearchParameters = {},
): Promise<readonly HeaderBreadcrumb[]> {
  const [section = "", id] = path;
  if (section === "timer") {
    return [HOME, TIMER];
  }
  const root = ROOTS.get(section);
  if (id === undefined) {
    if (root === undefined) {
      return [];
    }
    if (UNDER_HOME.has(root)) {
      return [HOME, { label: root.label }];
    }
    return [{ label: root.label }];
  }
  if (section === GRIMOIRES_SEGMENT && path.length === 2) {
    return await grimoireBreadcrumbs(user.id, id, query);
  }
  return [];
}

// The trail of a grimoire's page. It comes from the read that the page itself
// makes, so it sends no statement of its own.
async function grimoireBreadcrumbs(
  user: UserId,
  id: string,
  query: SearchParameters,
): Promise<readonly HeaderBreadcrumb[]> {
  const { view, target, exporting } = grimoireDestination(query);
  const page = await readGrimoirePage(user, id, view);
  if (page === undefined) {
    return [];
  }
  const { grimoire, section } = page;
  // A missing passage's page is Overview.
  if (section.kind === "overview" || section.kind === "missing") {
    return [HOME, GRIMOIRES, { label: grimoire.name, overview: grimoire }];
  }
  const trail = [
    HOME,
    GRIMOIRES,
    { label: grimoire.name, href: grimoirePath(grimoire.id) },
  ];
  if (section.kind === "members") {
    return [...trail, { label: GRIMOIRE_MEMBERS_COPY.heading }];
  }
  const { passage } = section;
  if (section.kind !== "essay") {
    return [...trail, { label: passage.name }];
  }
  if (exporting) {
    return [
      ...trail,
      { label: passage.name, href: grimoirePath(grimoire.id, passage.id) },
      { label: ESSAY_COPY.export },
    ];
  }
  // A paragraph's editor has no essay settings.
  if (target !== undefined) {
    return [...trail, { label: passage.name }];
  }
  return [
    ...trail,
    {
      label: passage.name,
      essay: {
        address: { grimoireId: grimoire.id, essayId: passage.id },
        wordGoal: section.essay.wordGoal,
      },
    },
  ];
}

export type { HeaderBreadcrumb };
export { headerBreadcrumbs, publicBreadcrumbs };
