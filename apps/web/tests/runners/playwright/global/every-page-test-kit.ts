// An address or more of every page, for the specs that visit them all.
import {
  essayExportPath,
  paragraphPath,
} from "@/util/features/essays/essay-path.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { sharedTimerPath } from "@/util/features/timer/shared-timer-path.ts";
import type { SeededSite } from "./seeded-site-test-kit.ts";

// The most statements that a page may send with an empty cache: the session
// check, the timer, the shell around the page (activity and schedules), and
// the page's own read. The number must not grow with what an account holds.
const PAGE_LIMIT = 4;
const MISSING_ID = "00000000-0000-4000-8000-000000000000";
// The right form for a link's token, so the page looks for it.
const TOKEN_LENGTH = 43;
const UNKNOWN_TOKEN = "a".repeat(TOKEN_LENGTH);

interface PageRow {
  readonly name: string;
  readonly path: (site: SeededSite) => string;
  readonly isSignedOut?: boolean;
  // Only for a page that may send more than PAGE_LIMIT, with the reason.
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

// Keyed by the page's file under src/app. The spec fails when a page has no
// key here.
const PAGES: Readonly<Record<string, readonly PageRow[]>> = {
  // The header renders beside every page, so each row below counts it.
  "@header/page.tsx": [],
  "@header/[...path]/page.tsx": [],
  "page.tsx": [
    { name: "Home", path: fixedPath("/") },
    { name: "Home, signed out", path: fixedPath("/"), isSignedOut: true },
  ],
  "badlands/page.tsx": [{ name: "Badlands", path: fixedPath("/badlands") }],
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
        reason:
          "the page reads the Zotero key by itself, before it asks Zotero",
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
      path: (site: SeededSite) =>
        grimoirePath(site.zoteroGrimoire, site.zoteroPassage),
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
      path: (site: SeededSite) =>
        paragraphPath(essayAddress(site), { id: site.paragraph }),
    },
    {
      name: "New paragraph",
      path: (site: SeededSite) => paragraphPath(essayAddress(site), {}),
    },
    {
      name: "Missing passage",
      path: ({ grimoire }: SeededSite) => grimoirePath(grimoire, MISSING_ID),
      exception: {
        limit: 5,
        reason:
          "the page reads the Overview once it finds that the passage is gone",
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
  "profile/page.tsx": [{ name: "Profile", path: fixedPath("/profile") }],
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
  "timer/setup/page.tsx": [
    { name: "Former timer address", path: fixedPath("/timer/setup") },
  ],
  "timer/[work]/[break]/[start]/page.tsx": [
    { name: "Timer link", path: fixedPath("/timer/50/10/1700000000000") },
  ],
  "timer/[...invalid]/page.tsx": [
    { name: "Invalid timer link", path: fixedPath("/timer/nope/x") },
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
