import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";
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

function essayAddress({ grimoire, essay }: SeededSite): {
  readonly grimoireId: SeededSite["grimoire"];
  readonly essayId: SeededSite["essay"];
} {
  return { grimoireId: grimoire, essayId: essay };
}

const PAGES: Readonly<Record<string, readonly PageRow[]>> = {
  "@header/page.tsx": [],
  "@header/[...path]/page.tsx": [],
  "page.tsx": [
    {
      name: "Home",
      path: fixedPath("/"),
      exception: {
        limit: 5,
        reason: "everyone's hits change the fight, so Home reads it anew once it finds one",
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
        limit: 5,
        reason: "the page reads who fought once it finds the last fight",
      },
    },
  ],
  "fight/[mode]/page.tsx": [
    {
      name: "Monsters for a live fight",
      path: fixedPath(fightModePath("live")),
      isResting: true,
    },
    {
      name: "Monsters for a correspondence fight",
      path: fixedPath(fightModePath("correspondence")),
      isResting: true,
    },
  ],
  "fight/[mode]/[monster]/page.tsx": [
    {
      name: "New live fight",
      path: fixedPath(startFightPath("live", "gnome")),
      isResting: true,
    },
    {
      name: "New correspondence fight",
      path: fixedPath(startFightPath("correspondence", "gnome")),
      isResting: true,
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
  "priorities/page.tsx": [{ name: "Priorities", path: fixedPath("/priorities") }],
  "credits/page.tsx": [
    { name: "Credits", path: fixedPath("/credits") },
    {
      name: "Credits, signed out",
      path: fixedPath("/credits"),
      isSignedOut: true,
    },
  ],
  "grimoires/page.tsx": [
    { name: "Grimoires", path: fixedPath("/grimoires") },
    { name: "Grimoires search", path: fixedPath("/grimoires?q=fern") },
  ],
  "grimoires/[grimoireId]/page.tsx": [
    {
      name: "Overview",
      path: ({ grimoire }: SeededSite) => grimoirePath(grimoire),
    },
    {
      name: "Members",
      path: ({ grimoire }: SeededSite) => grimoirePath(grimoire, "members"),
    },
    {
      name: "Zotero settings",
      path: ({ grimoire }: SeededSite) => grimoirePath(grimoire, "zotero"),
      exception: {
        limit: 5,
        reason: "the page reads the Zotero key by itself, before it asks Zotero",
      },
    },
    {
      name: "Task passage",
      path: ({ grimoire, tasks }: SeededSite) => grimoirePath(grimoire, tasks),
    },
    {
      name: "Tally passage",
      path: ({ grimoire, tally }: SeededSite) => grimoirePath(grimoire, tally),
    },
    {
      name: "Zotero List passage",
      path: (site: SeededSite) => grimoirePath(site.zoteroGrimoire, site.zoteroPassage),
    },
    {
      name: "Essay",
      path: ({ grimoire, essay }: SeededSite) => grimoirePath(grimoire, essay),
    },
    {
      name: "Essay export",
      path: (site: SeededSite) => essayExportPath(essayAddress(site)),
    },
    {
      name: "Paragraph",
      path: (site: SeededSite) => paragraphPath(essayAddress(site), { id: site.paragraph }),
    },
    {
      name: "New paragraph",
      path: (site: SeededSite) => paragraphPath(essayAddress(site), { place: { kind: "end" } }),
    },
    {
      name: "Missing passage",
      path: ({ grimoire }: SeededSite) => grimoirePath(grimoire, MISSING_ID),
      exception: {
        limit: 5,
        reason: "the page reads the Overview once it finds that the passage is gone",
      },
    },
    {
      name: "Missing grimoire",
      path: fixedPath(`/grimoires/${MISSING_ID}`),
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
