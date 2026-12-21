import type { Route } from "next";
import { readEssayTools } from "@/server/reads/essays/essay-word-reads.ts";
import { getGrimoire } from "@/server/reads/grimoires/grimoire-reads.ts";
import { readGrimoireSection } from "@/server/views/grimoires/grimoire-section.ts";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { UserId } from "@/shared/domain/ids.ts";
import { GRIMOIRES_PATH, GRIMOIRES_SEGMENT } from "@/shared/domain/routes.ts";
import type { Breadcrumb } from "@/shared/presentation/breadcrumb.ts";
import { CREDITS_COPY } from "@/shared/presentation/copy/credits.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/shared/presentation/copy/grimoire-members.ts";
import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { PROFILE_COPY } from "@/shared/presentation/copy/profile.ts";
import { SETTINGS_COPY } from "@/shared/presentation/copy/settings.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";

interface HeaderBreadcrumb extends Breadcrumb {
  readonly overview?: Grimoire;
  readonly essay?: {
    readonly address: EssayAddress;
    readonly wordGoal: number | null;
  };
}

const HOME: Breadcrumb & { readonly href: Route } = {
  label: HOME_COPY.heading,
  href: "/",
};
const GRIMOIRES: Breadcrumb & { readonly href: Route } = {
  label: GRIMOIRES_PAGE_COPY.name,
  href: GRIMOIRES_PATH,
};
const BADLANDS: Breadcrumb & { readonly href: Route } = {
  label: FIGHTS_COPY.badlands,
  href: "/badlands",
};
const TIMER: Breadcrumb = { label: TIMER_COPY.heading };

const ROOTS: ReadonlyMap<string, Breadcrumb & { readonly href: Route }> =
  new Map([
    ["grimoires", GRIMOIRES],
    ["badlands", BADLANDS],
    ["profile", { label: PROFILE_COPY.heading, href: "/profile" }],
    ["settings", { label: SETTINGS_COPY.heading, href: "/settings" }],
    ["credits", { label: CREDITS_COPY.heading, href: "/credits" }],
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
// Resolve names only through the same acting-user stores as the page. Unknown
// or inaccessible destinations, such as Invitations for anyone but an admin,
// expose no trail. The last item is the page's heading, so it is worded as
// the page names itself. The header slot calls this on
// each matched navigation, including history restoration, rather than keeping
// page registrations in client state.
async function headerBreadcrumbs(
  user: { readonly id: UserId },
  path: readonly string[],
  {
    section: passageSection,
    showEssaySettings = false,
    exporting = false,
  }: {
    readonly section?: string | undefined;
    readonly showEssaySettings?: boolean;
    readonly exporting?: boolean;
  } = {},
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
    const grimoire = await getGrimoire(user.id, id);
    if (grimoire === undefined) {
      return [];
    }
    const current = await readGrimoireSection(
      user.id,
      grimoire.id,
      passageSection,
    );
    const grimoireCrumb = {
      label: grimoire.name,
      href: grimoirePath(grimoire.id),
    };
    if (current.kind === "passage") {
      const { passage } = current;
      if (exporting === true && passage.type === "essay") {
        return [
          HOME,
          GRIMOIRES,
          grimoireCrumb,
          { label: passage.name, href: grimoirePath(grimoire.id, passage.id) },
          { label: ESSAY_COPY.export },
        ];
      }
      let essay: HeaderBreadcrumb["essay"];
      if (showEssaySettings === true && passage.type === "essay") {
        const address = { questId: grimoire.id, essayId: passage.id };
        const tools = await readEssayTools(user.id, address);
        if (tools !== undefined) {
          essay = { address, wordGoal: tools.wordGoal };
        }
      }
      return [
        HOME,
        GRIMOIRES,
        grimoireCrumb,
        { label: passage.name, ...(essay !== undefined && { essay }) },
      ];
    }
    if (current.kind === "members") {
      return [
        HOME,
        GRIMOIRES,
        grimoireCrumb,
        { label: GRIMOIRE_MEMBERS_COPY.heading },
      ];
    }
    return [HOME, GRIMOIRES, { label: grimoire.name, overview: grimoire }];
  }
  return [];
}

export type { HeaderBreadcrumb };
export { headerBreadcrumbs, publicBreadcrumbs };
