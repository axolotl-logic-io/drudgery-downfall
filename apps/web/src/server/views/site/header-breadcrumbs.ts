import type { Route } from "next";
import { readEssayTools } from "@/server/reads/essays/essay-word-reads.ts";
import { getGrimoire } from "@/server/reads/grimoires/grimoire-reads.ts";
import { readGrimoireSection } from "@/server/views/grimoires/grimoire-section.ts";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { UserId } from "@/shared/domain/ids.ts";
import { GRIMOIRES_SEGMENT, LIBRARY_PATH } from "@/shared/domain/routes.ts";
import {
  parseGlobalTimerSchedule,
  TIMER_PATH,
  type TimerSchedule,
} from "@/shared/domain/timer/schedule.ts";
import type { Breadcrumb } from "@/shared/presentation/breadcrumb.ts";
import { ACTIVITIES_COPY } from "@/shared/presentation/copy/activities.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { PROFILE_COPY } from "@/shared/presentation/copy/profile.ts";
import { SETTINGS_COPY } from "@/shared/presentation/copy/settings.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import { sharedTimerAccount } from "@/shared/presentation/timer/shared-timer.ts";

interface HeaderBreadcrumb extends Breadcrumb {
  readonly overview?: Grimoire;
  readonly essay?: {
    readonly address: EssayAddress;
    readonly wordGoal: number | null;
  };
  // A running timer's schedule, whose tools the band shows at its right.
  readonly timer?: TimerSchedule;
  readonly timerAccount?: UserId;
}

// /timer/<work>/<break>/<start>.
const TIMER_LINK_DEPTH = 4;
const ACTIVITY_EDIT_PATH_DEPTH = 3;

const HOME: Breadcrumb & { readonly href: Route } = {
  label: HOME_COPY.heading,
  href: "/",
};
const LIBRARY: Breadcrumb & { readonly href: Route } = {
  label: LIBRARY_COPY.name,
  href: LIBRARY_PATH,
};
const ACTIVITIES: Breadcrumb & { readonly href: Route } = {
  label: ACTIVITIES_COPY.title,
  href: "/activities",
};
const BADLANDS: Breadcrumb & { readonly href: Route } = {
  label: FIGHTS_COPY.badlands,
  href: "/badlands",
};
const TIMER_ROOT: Breadcrumb & { readonly href: Route } = {
  label: TIMER_COPY.heading,
  href: TIMER_PATH,
};

const ROOTS: ReadonlyMap<string, Breadcrumb & { readonly href: Route }> =
  new Map([
    ["library", LIBRARY],
    ["badlands", BADLANDS],
    ["profile", { label: PROFILE_COPY.heading, href: "/profile" }],
    ["settings", { label: SETTINGS_COPY.heading, href: "/settings" }],
  ]);

// The sections whose trails start at Home for a signed-in user. Profile
// and Settings stand alone.
const UNDER_HOME: ReadonlySet<Breadcrumb> = new Set([LIBRARY, BADLANDS]);

function timerLinkBreadcrumbs(
  root: Breadcrumb,
  path: readonly string[],
): readonly HeaderBreadcrumb[] {
  if (path.length !== TIMER_LINK_DEPTH) {
    return [];
  }
  const [, work, rest, start] = path;
  const schedule = parseGlobalTimerSchedule({ work, break: rest, start });
  if (schedule === undefined) {
    return [root, { label: TIMER_COPY.unknownTrail }];
  }
  const label = TIMER_COPY.scheduleName(
    schedule.workMinutes,
    schedule.breakMinutes,
  );
  return [root, { label, timer: schedule }];
}

// The trail of a page anyone may open, signed in or not: the Timer's setup
// and its links. Any other path has none.
function publicBreadcrumbs(
  path: readonly string[],
): readonly HeaderBreadcrumb[] {
  const [section, id] = path;
  if (section !== "timer") {
    return [];
  }
  if (id === undefined) {
    return [{ label: TIMER_ROOT.label }];
  }
  if (id === "setup" && path.length === 2) {
    return [TIMER_ROOT, { label: TIMER_COPY.startNewTimer }];
  }
  const account = sharedTimerAccount(`/${path.join("/")}`);
  if (account !== undefined) {
    return [
      TIMER_ROOT,
      { label: TIMER_COPY.sharedHeading, timerAccount: account },
    ];
  }
  return timerLinkBreadcrumbs(TIMER_ROOT, path);
}

// The Library, grimoires, Timer and Badlands start their trail at Home.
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
  }: {
    readonly section?: string | undefined;
    readonly showEssaySettings?: boolean;
  } = {},
): Promise<readonly HeaderBreadcrumb[]> {
  const [section = "", id] = path;
  if (section === "timer") {
    const trail = publicBreadcrumbs(path);
    if (trail.length === 0) {
      return trail;
    }
    return [HOME, ...trail];
  }
  if (section === "activities") {
    if (path.length === 1) {
      return [HOME, ACTIVITIES];
    }
    if (id === "new" && path.length === 2) {
      return [HOME, ACTIVITIES, { label: ACTIVITIES_COPY.newTitle }];
    }
    if (
      id !== undefined &&
      path.length === ACTIVITY_EDIT_PATH_DEPTH &&
      path[2] === "edit"
    ) {
      return [HOME, ACTIVITIES, { label: ACTIVITIES_COPY.editTitle }];
    }
    return [];
  }
  if (path.length === 0) {
    return [{ label: HOME.label }];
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
    if (current.kind === "passage") {
      const { passage } = current;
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
        LIBRARY,
        { label: grimoire.name, href: grimoirePath(grimoire.id) },
        { label: passage.name, ...(essay !== undefined && { essay }) },
      ];
    }
    if (current.kind === "members") {
      return [HOME, LIBRARY, { label: grimoire.name }];
    }
    return [HOME, LIBRARY, { label: grimoire.name, overview: grimoire }];
  }
  return [];
}

export type { HeaderBreadcrumb };
export { headerBreadcrumbs, publicBreadcrumbs };
