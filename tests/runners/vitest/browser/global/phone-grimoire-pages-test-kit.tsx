// The phone checks' pages of Grimoires and of one grimoire, with its essays,
// for PHONE_PAGES (phone-pages-test-kit.tsx).

import type { JSX } from "react";
import { vi } from "vitest";
import { page } from "vitest/browser";
import { mockGrimoireOverview } from "#tests/runners/vitest/browser/shared/grimoire-overview-test-kit.ts";
import {
  mockEssayPage,
  mockGrimoirePage,
} from "#tests/runners/vitest/browser/shared/grimoire-page-test-kit.ts";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { MABEL_ACTIVITY } from "#tests/runners/vitest/browser/shared/health-reads-test-kit.ts";
import { grimoirePanel } from "#tests/runners/vitest/browser/shared/parts/grimoire-panel/browser.ts";
import {
  LONG_GRIMOIRE_NAME,
  LONG_NAME_REPEATS,
  NO_PARAMS,
  noData,
  type PhonePage,
  signedInPage,
} from "#tests/runners/vitest/browser/shared/phone-page-parts-test-kit.tsx";
import { SIGNED_IN_USER } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
  sampleUserId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import {
  GRIMOIRE_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoirePeople } from "@/domain/features/grimoires/membership.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { readGrimoireIndex } from "@/server/features/grimoires/grimoire-index-reads.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";

const GRIMOIRE_PARAMS = Promise.resolve({ grimoireId: FOX_GRIMOIRE.id });
const GRIMOIRES_PATH = ["grimoires"] as const;
const GRIMOIRE_PATH = ["grimoires", FOX_GRIMOIRE.id] as const;

const LONG_GRIMOIRE: Grimoire = { ...FOX_GRIMOIRE, name: LONG_GRIMOIRE_NAME };

// The grimoire's people, with a member and an invitation whose names run long.
const GRIMOIRE_PEOPLE: GrimoirePeople = {
  owner: { id: SIGNED_IN_USER.id, displayName: "Morgan" },
  members: [
    {
      id: sampleUserId(),
      displayName: "Raewyn".repeat(LONG_NAME_REPEATS),
      joinedAt: new Date("2026-11-01T09:00:00Z"),
    },
  ],
  invited: [
    {
      id: sampleUserId(),
      displayName: "ash@example.test",
      invitedAt: new Date("2026-11-02T09:00:00Z"),
    },
  ],
};

// The Grimoires page, with nothing pinned: a private grimoire and a shared one,
// each under a long name.
const grimoiresPage = signedInPage(
  () => {
    vi.mocked(readGrimoireIndex).mockResolvedValue({
      timeZone: "UTC",
      pinned: [],
      pending: [],
      entries: [
        {
          grimoire: {
            ...FOX_GRIMOIRE,
            id: sampleGrimoireId(),
            name: LONG_GRIMOIRE_NAME,
          },
          lastActive: FOX_GRIMOIRE.createdAt,
          openTasks: 3,
          passageCount: 3,
        },
        {
          grimoire: {
            ...FOX_GRIMOIRE,
            name: LONG_GRIMOIRE_NAME,
            sharing: { kind: "joined", owner: "Rowan Hollingsworth-Abernathy" },
          },
          lastActive: FOX_GRIMOIRE.createdAt,
          openTasks: 12,
          passageCount: 2,
        },
      ],
    });
  },
  () => GrimoiresPage({ params: NO_PARAMS, searchParams: NO_PARAMS }),
);

// A grimoire's page, as its owner sees it.
function grimoirePageFor(
  section = "overview",
  {
    setup = noData,
    paragraph,
    exporting,
  }: {
    readonly setup?: () => void;
    readonly paragraph?: string;
    readonly exporting?: string;
  } = {},
): () => Promise<JSX.Element> {
  return signedInPage(
    () => {
      vi.mocked(readActivityNow).mockResolvedValue(MABEL_ACTIVITY);
      mockGrimoireOverview(undefined, LONG_GRIMOIRE);
      setup();
    },
    () =>
      GrimoirePage({
        params: GRIMOIRE_PARAMS,
        searchParams: Promise.resolve({
          section,
          paragraph,
          export: exporting,
        }),
      }),
  );
}

const grimoirePage = grimoirePageFor();

const ESSAY: Passage = {
  id: samplePassageId(),
  type: "essay",
  name: LONG_GRIMOIRE_NAME,
  position: 0,
  version: 0,
};

const SECTION = {
  id: sampleNodeId(),
  parentId: null,
  kind: "section",
  name: LONG_GRIMOIRE_NAME,
  version: 0,
} as const;
const EMPTY_SECTION = sampleNodeId();
const PARAGRAPH = {
  id: sampleNodeId(),
  parentId: SECTION.id,
  kind: "paragraph",
  content: LONG_GRIMOIRE_NAME,
  version: 0,
} as const;

// A page of ESSAY, with these nodes in its outline.
function essayPage(
  name: string,
  nodes: readonly (typeof PARAGRAPH | typeof SECTION)[],
  search: { readonly paragraph?: string; readonly exporting?: string } = {},
): PhonePage {
  return {
    name,
    path: GRIMOIRE_PATH,
    section: ESSAY.id,
    render: grimoirePageFor(ESSAY.id, {
      setup: () => {
        mockEssayPage(ESSAY, { nodes, wordGoal: 2000 }, LONG_GRIMOIRE);
      },
      ...search,
    }),
  };
}

const GRIMOIRE_PHONE_PAGES: readonly PhonePage[] = [
  { name: "Grimoires", path: GRIMOIRES_PATH, render: grimoiresPage },
  {
    name: "Grimoires with New grimoire open",
    path: GRIMOIRES_PATH,
    render: grimoiresPage,
    open: async (): Promise<void> => {
      await page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open)).click();
      await page
        .getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title))
        .findElement();
    },
  },
  { name: "a grimoire", path: GRIMOIRE_PATH, render: grimoirePage },
  essayPage("an essay with an outline", [SECTION]),
  essayPage("an essay's paragraph editor", [SECTION, PARAGRAPH], {
    paragraph: PARAGRAPH.id,
  }),
  // The export names the empty section as left out.
  essayPage(
    "an essay's Export page",
    [{ ...SECTION, id: EMPTY_SECTION }, SECTION, PARAGRAPH],
    { exporting: "1" },
  ),
  {
    name: "a grimoire with its panel open",
    path: GRIMOIRE_PATH,
    render: grimoirePage,
    open: async (): Promise<void> => {
      await grimoirePanel.open();
      await page.getByRole(...named("button", TIMER_COPY.start)).click();
    },
  },
  {
    name: "a grimoire's Members",
    path: GRIMOIRE_PATH,
    section: "members",
    render: grimoirePageFor("members", {
      setup: () => {
        mockGrimoirePage(
          { kind: "members", people: GRIMOIRE_PEOPLE },
          LONG_GRIMOIRE,
        );
      },
    }),
  },
  {
    name: "a grimoire with its title editor open",
    path: GRIMOIRE_PATH,
    render: grimoirePage,
    open: async (): Promise<void> => {
      await page.getByRole(...named("button", GRIMOIRE_COPY.settings)).click();
      await page
        .getByRole(...named("textbox", GRIMOIRE_COPY.titleLabel))
        .findElement();
    },
  },
];

export { GRIMOIRE_PHONE_PAGES };
