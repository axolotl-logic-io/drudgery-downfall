import { goalPath, zoteroSetupPath } from "@/shared/features/goals/goal-path.ts";
import {
  fightModePath,
  skirmishPath,
  skirmishStreamPath,
  startFightPath,
} from "@/shared/features/skirmishes/skirmish-path.ts";
import { essayExportPath, paragraphPath } from "@/web/shared/features/essays/essay-path.ts";
import { sharedTimerPath } from "@/web/shared/features/timer/shared-timer-path.ts";
import type { SeededSite } from "./seeded-site-test-kit.ts";

const PAGE_LIMIT = 4;
// The read is cached by itself, so most page loads don't send it.
const REVIEWED = {
  limit: PAGE_LIMIT + 1,
  reason: "the page first reads whether the account's goals need a review",
};
const MISSING_ID = "00000000-0000-4000-8000-000000000000";
const TOKEN_LENGTH = 43;
const UNKNOWN_TOKEN = "a".repeat(TOKEN_LENGTH);

interface PageRow {
  readonly name: string;
  readonly path: (site: SeededSite) => string;
  readonly isSignedOut?: boolean;
  /** Opens for the site's resting account, which isn't in a fight. */
  readonly isResting?: boolean;
  readonly exception?: { readonly limit: number; readonly reason: string };
}

function fixedPath(path: string): PageRow["path"] {
  return () => path;
}

function essayAddress({ goal, essay }: SeededSite): {
  readonly goalId: SeededSite["goal"];
  readonly essayId: SeededSite["essay"];
} {
  return { goalId: goal, essayId: essay };
}

const PAGES: Readonly<Record<string, readonly PageRow[]>> = {
  "@header/page.tsx": [],
  "@header/[...path]/page.tsx": [],
  "page.tsx": [
    {
      name: "Home",
      path: fixedPath("/"),
      exception: {
        limit: 6,
        reason:
          "after the review read, Home reads the fight anew once it finds one, because everyone's hits change it",
      },
    },
    { name: "Home, signed out", path: fixedPath("/"), isSignedOut: true },
  ],
  "fight/page.tsx": [
    {
      name: "Fight",
      path: fixedPath("/fight"),
      exception: {
        limit: 7,
        reason: "the page reads the skirmish, its fighters and its pins besides what Home reads",
      },
    },
    {
      name: "Fight, after the last one ended",
      path: fixedPath("/fight"),
      isResting: true,
      exception: {
        limit: 6,
        reason:
          "the page reads who fought once it finds the last fight, then whether the goals need a review",
      },
    },
  ],
  "fight/[mode]/page.tsx": [
    {
      name: "Monsters for a live fight",
      path: fixedPath(fightModePath("live")),
      isResting: true,
      exception: REVIEWED,
    },
    {
      name: "Monsters for a correspondence fight",
      path: fixedPath(fightModePath("correspondence")),
      isResting: true,
      exception: REVIEWED,
    },
  ],
  "fight/[mode]/[monster]/page.tsx": [
    {
      name: "New live fight",
      path: fixedPath(startFightPath("live", "gnome")),
      isResting: true,
      exception: REVIEWED,
    },
    {
      name: "New correspondence fight",
      path: fixedPath(startFightPath("correspondence", "gnome")),
      isResting: true,
      exception: REVIEWED,
    },
  ],
  "s/[code]/page.tsx": [
    {
      name: "Skirmish",
      path: ({ skirmish }: SeededSite) => skirmishPath(skirmish),
      exception: {
        limit: 7,
        reason: "the page reads the skirmish, its fighters and its pins besides what Home reads",
      },
    },
    {
      name: "Skirmish invitation",
      path: ({ otherSkirmish }: SeededSite) => skirmishPath(otherSkirmish),
      exception: {
        limit: 5,
        reason: "the page reads who fights once it finds the skirmish",
      },
    },
    {
      name: "Skirmish invitation, signed out",
      path: ({ skirmish }: SeededSite) => skirmishPath(skirmish),
      isSignedOut: true,
    },
    {
      name: "Skirmish stream",
      path: ({ skirmish }: SeededSite) => skirmishStreamPath(skirmish),
      isSignedOut: true,
    },
  ],
  "store/page.tsx": [{ name: "Store", path: fixedPath("/store") }],
  "cli/approve/page.tsx": [
    { name: "CLI approval, nothing waiting", path: fixedPath("/cli/approve") },
  ],
  "cli/device/page.tsx": [{ name: "CLI device code", path: fixedPath("/cli/device") }],
  "priorities/page.tsx": [
    { name: "Priorities", path: fixedPath("/priorities"), exception: REVIEWED },
  ],
  "credits/page.tsx": [
    { name: "Credits", path: fixedPath("/credits") },
    {
      name: "Credits, signed out",
      path: fixedPath("/credits"),
      isSignedOut: true,
    },
  ],
  "goals/page.tsx": [
    { name: "Goals", path: fixedPath("/goals"), exception: REVIEWED },
    { name: "Goals search", path: fixedPath("/goals?q=fern"), exception: REVIEWED },
  ],
  "goals/new/page.tsx": [{ name: "New goal", path: fixedPath("/goals/new") }],
  "goals/[goalId]/page.tsx": [
    {
      name: "Overview",
      path: ({ goal }: SeededSite) => goalPath(goal),
      exception: REVIEWED,
    },
    {
      name: "Zotero settings",
      path: ({ goal }: SeededSite) => zoteroSetupPath(goal),
      exception: {
        limit: 6,
        reason:
          "after the review read, the page reads the Zotero key by itself, before it asks Zotero",
      },
    },
    {
      name: "Missing goal",
      path: fixedPath(`/goals/${MISSING_ID}`),
      exception: REVIEWED,
    },
  ],
  "goals/[goalId]/[part]/page.tsx": [
    {
      name: "Members",
      path: ({ goal }: SeededSite) => goalPath(goal, "members"),
      exception: REVIEWED,
    },
    {
      name: "Task",
      path: ({ goal, task }: SeededSite) => goalPath(goal, task),
      exception: REVIEWED,
    },
    {
      name: "Habit",
      path: ({ goal, habit }: SeededSite) => goalPath(goal, habit),
      exception: REVIEWED,
    },
    {
      name: "Tally",
      path: ({ goal, tally }: SeededSite) => goalPath(goal, tally),
      exception: REVIEWED,
    },
    {
      name: "Former address of an essay",
      path: ({ goal, essay }: SeededSite) => `${goalPath(goal)}?section=${essay}`,
      exception: REVIEWED,
    },
    {
      name: "Tasks",
      path: ({ goal, tasks }: SeededSite) => goalPath(goal, tasks),
      exception: REVIEWED,
    },
    {
      name: "Tallies",
      path: ({ goal, tallies }: SeededSite) => goalPath(goal, tallies),
      exception: REVIEWED,
    },
    {
      name: "Zotero List",
      path: (site: SeededSite) => goalPath(site.zoteroGoal, site.zoteroPassage),
      exception: REVIEWED,
    },
    {
      name: "Essay",
      path: ({ goal, essay }: SeededSite) => goalPath(goal, essay),
      exception: REVIEWED,
    },
    {
      name: "Essay export",
      path: (site: SeededSite) => essayExportPath(essayAddress(site)),
      exception: REVIEWED,
    },
    {
      name: "Paragraph",
      path: (site: SeededSite) => paragraphPath(essayAddress(site), { id: site.paragraph }),
      exception: REVIEWED,
    },
    {
      name: "New paragraph",
      path: (site: SeededSite) => paragraphPath(essayAddress(site), { place: { kind: "end" } }),
      exception: REVIEWED,
    },
    {
      name: "Missing passage",
      path: ({ goal }: SeededSite) => goalPath(goal, MISSING_ID),
      exception: {
        limit: 6,
        reason:
          "after the review read, the page reads the Overview once it finds that the passage is gone",
      },
    },
  ],
  "login/page.tsx": [
    { name: "Sign in", path: fixedPath("/login") },
    {
      name: "Sign in, signed out",
      path: fixedPath("/login"),
      isSignedOut: true,
    },
  ],
  "login/link/page.tsx": [
    {
      name: "Unknown sign-in link",
      path: fixedPath(`/login/link?token=${UNKNOWN_TOKEN}`),
      isSignedOut: true,
    },
  ],
  // With at most five goals that have a why, the page goes on to Home.
  "review/page.tsx": [{ name: "Choose your goals, not needed", path: fixedPath("/review") }],
  "settings/page.tsx": [{ name: "Settings", path: fixedPath("/settings") }],
  "signup/page.tsx": [
    { name: "Sign up", path: fixedPath("/signup") },
    {
      name: "Sign up, signed out",
      path: fixedPath("/signup"),
      isSignedOut: true,
    },
  ],
  "timer/page.tsx": [
    { name: "Timer", path: fixedPath("/timer") },
    { name: "Timer, signed out", path: fixedPath("/timer"), isSignedOut: true },
  ],
  "timer/setup/page.tsx": [{ name: "Former timer address", path: fixedPath("/timer/setup") }],
  "timer/[...invalid]/page.tsx": [
    { name: "Invalid timer link", path: fixedPath("/timer/nope/x") },
    { name: "Former global timer link", path: fixedPath("/timer/50/10/0") },
  ],
  "timer/user/[account]/page.tsx": [
    {
      name: "Shared timer",
      path: ({ account }: SeededSite) => sharedTimerPath(account.id),
    },
    {
      name: "Shared timer, signed out",
      path: ({ account }: SeededSite) => sharedTimerPath(account.id),
      isSignedOut: true,
    },
  ],
};

export type { PageRow };
export { PAGE_LIMIT, PAGES };
