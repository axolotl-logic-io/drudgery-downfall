import type { Route } from "next";
import { connection } from "next/server";
import { type Clock, systemNow } from "@/clock.ts";
import type { Breadcrumb } from "@/components/breadcrumb.ts";
import type { EssayAddress } from "@/essays/essay-store.ts";
import { readEssayTools } from "@/essays/essay-word-store.ts";
import { type Grimoire, getGrimoire } from "@/grimoires/store.ts";
import type { UserId } from "@/ids.ts";
import { GRIMOIRES_SEGMENT, grimoirePath, LIBRARY_PATH } from "@/routes.ts";
import { readGrimoireSection } from "@/server/views/grimoires/grimoire-section.ts";
import {
  parseTimerSchedule,
  TIMER_PATH,
  type TimerSchedule,
  timerPhaseAt,
} from "@/timer/schedule.ts";
import { isSharedTimerPath } from "@/timer/shared-timer.ts";
import { FIGHTS_COPY } from "@/ui/copy/fights.ts";
import { HOME_COPY } from "@/ui/copy/home.ts";
import { LIBRARY_COPY } from "@/ui/copy/library.ts";
import { PROFILE_COPY } from "@/ui/copy/profile.ts";
import { SETTINGS_COPY } from "@/ui/copy/settings.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

interface HeaderBreadcrumb extends Breadcrumb {
  readonly overview?: Grimoire;
  readonly essay?: {
    readonly address: EssayAddress;
    readonly wordGoal: number | null;
  };
  // A running timer's schedule, whose tools the band shows at its right.
  readonly timer?: TimerSchedule;
}

// /timer/<work>/<break>/<start>.
const TIMER_LINK_DEPTH = 4;

const HOME: Breadcrumb & { readonly href: Route } = {
  label: HOME_COPY.heading,
  href: "/",
};
const LIBRARY: Breadcrumb & { readonly href: Route } = {
  label: LIBRARY_COPY.name,
  href: LIBRARY_PATH,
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

// A timer link's trail: the Timer, then the schedule it names. Once the
// schedule has started, its crumb carries it for the band's timer tools; a
// link whose start is still ahead shows no countdown, so it gets none.
// Whether it has started is read at the request, never in a prerender.
async function timerLinkBreadcrumbs(
  root: Breadcrumb,
  path: readonly string[],
  clock: Clock,
): Promise<readonly HeaderBreadcrumb[]> {
  if (path.length !== TIMER_LINK_DEPTH) {
    return [];
  }
  const [, work, rest, start] = path;
  const schedule = parseTimerSchedule({ work, break: rest, start });
  if (schedule === undefined) {
    return [root, { label: TIMER_COPY.unknownTrail }];
  }
  const label = TIMER_COPY.scheduleName(
    schedule.workMinutes,
    schedule.breakMinutes,
  );
  await connection();
  if (timerPhaseAt(schedule, clock().getTime()).kind === "not-started") {
    return [root, { label }];
  }
  return [root, { label, timer: schedule }];
}

// The trail of a page anyone may open, signed in or not: the Timer's setup
// and its links. Any other path has none.
async function publicBreadcrumbs(
  path: readonly string[],
  clock: Clock = systemNow,
): Promise<readonly HeaderBreadcrumb[]> {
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
  if (isSharedTimerPath(`/${path.join("/")}`)) {
    return [TIMER_ROOT, { label: TIMER_COPY.sharedHeading }];
  }
  return await timerLinkBreadcrumbs(TIMER_ROOT, path, clock);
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
    clock = systemNow,
    section: passageSection,
    showEssaySettings = false,
  }: {
    readonly clock?: Clock;
    readonly section?: string | undefined;
    readonly showEssaySettings?: boolean;
  } = {},
): Promise<readonly HeaderBreadcrumb[]> {
  const [section = "", id] = path;
  if (section === "timer") {
    const trail = await publicBreadcrumbs(path, clock);
    if (trail.length === 0) {
      return trail;
    }
    return [HOME, ...trail];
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
