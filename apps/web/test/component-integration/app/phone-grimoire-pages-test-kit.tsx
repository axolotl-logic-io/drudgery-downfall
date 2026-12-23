// The phone checks' pages of Quests and of one quest, with its essays, for
// PHONE_PAGES (phone-pages-test-kit.tsx).

import type { JSX } from "react";
import { vi } from "vitest";
import { page } from "vitest/browser";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import {
  GRIMOIRE_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { NODE_ID } from "@/domain/features/essays/outline.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoirePeople } from "@/domain/features/grimoires/membership.ts";
import {
  PASSAGE_ID,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import { readGrimoireIndex } from "@/server/db/features/grimoires/grimoire-index-reads.ts";
import { readActivityNow } from "@/server/db/features/health/health-reads.ts";
import { grimoireIdFixture, userIdFixture } from "../../support/id-fixtures.ts";
import { grimoirePanel } from "../../support/parts/grimoire-panel/browser.ts";
import { named } from "../../support/stable/named.ts";
import { SIGNED_IN_USER } from "../auth/current-user-test-kit.ts";
import { mockGrimoireOverview } from "../grimoires/grimoire-overview-fixtures.ts";
import {
  mockEssayPage,
  mockGrimoirePage,
} from "../grimoires/grimoire-page-mock.ts";
import { MABEL_ACTIVITY } from "../health/health-reads-test-kit.ts";
import { FOX_GRIMOIRE } from "./page-fixtures.ts";
import {
  LONG_GRIMOIRE_NAME,
  LONG_NAME_REPEATS,
  NO_PARAMS,
  noData,
  type PhonePage,
  signedInPage,
} from "./phone-page-test-kit.tsx";

const GRIMOIRE_PARAMS = Promise.resolve({ grimoireId: FOX_GRIMOIRE.id });
const GRIMOIRES_PATH = ["grimoires"] as const;
const QUEST_PATH = ["grimoires", FOX_GRIMOIRE.id] as const;

const LONG_GRIMOIRE: Grimoire = { ...FOX_GRIMOIRE, name: LONG_GRIMOIRE_NAME };

// The quest's people, with a member and an invitation whose names run long.
const GRIMOIRE_PEOPLE: GrimoirePeople = {
  owner: { id: SIGNED_IN_USER.id, displayName: "Morgan" },
  members: [
    {
      id: userIdFixture(),
      displayName: "Raewyn".repeat(LONG_NAME_REPEATS),
      joinedAt: new Date("2026-11-01T09:00:00Z"),
    },
  ],
  invited: [
    {
      id: userIdFixture(),
      displayName: "ash@example.test",
      invitedAt: new Date("2026-11-02T09:00:00Z"),
    },
  ],
};

// The Quests page, with nothing pinned: Life, renamed to a long name, and
// one shared quest under a long name.
const grimoiresPage = signedInPage(
  () => {
    vi.mocked(readGrimoireIndex).mockResolvedValue({
      pinned: [],
      pending: [],
      entries: [
        {
          quest: {
            ...FOX_GRIMOIRE,
            id: grimoireIdFixture(),
            name: LONG_GRIMOIRE_NAME,
            life: true,
          },
          lastActive: FOX_GRIMOIRE.createdAt,
          openTasks: 3,
          passageCount: 3,
        },
        {
          quest: {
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

// A quest's page, as its owner sees it.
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
  id: PASSAGE_ID.parse(crypto.randomUUID()),
  type: "essay",
  name: LONG_GRIMOIRE_NAME,
  position: 0,
  version: 0,
};

const SECTION = {
  id: NODE_ID.parse(crypto.randomUUID()),
  parentId: null,
  kind: "section",
  name: LONG_GRIMOIRE_NAME,
  version: 0,
} as const;
const EMPTY_SECTION = NODE_ID.parse(crypto.randomUUID());
const PARAGRAPH = {
  id: NODE_ID.parse(crypto.randomUUID()),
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
    path: QUEST_PATH,
    section: ESSAY.id,
    render: grimoirePageFor(ESSAY.id, {
      setup: () => {
        mockEssayPage(ESSAY, { nodes, wordGoal: 2000 }, LONG_GRIMOIRE);
      },
      ...search,
    }),
  };
}

// Opens the New quest dialog, on its Template step.
async function openNewGrimoire(): Promise<ReturnType<typeof page.getByRole>> {
  await page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open)).click();
  const dialog = page.getByRole(...named("dialog", NEW_GRIMOIRE_COPY.title));
  await dialog.findElement();
  return dialog;
}

const GRIMOIRE_PHONE_PAGES: readonly PhonePage[] = [
  { name: "Grimoires", path: GRIMOIRES_PATH, render: grimoiresPage },
  {
    name: "the Template step of New quest",
    path: GRIMOIRES_PATH,
    render: grimoiresPage,
    open: async (): Promise<void> => {
      await openNewGrimoire();
    },
  },
  {
    name: "the Details step of New quest",
    path: GRIMOIRES_PATH,
    render: grimoiresPage,
    open: async (): Promise<void> => {
      const dialog = await openNewGrimoire();
      await dialog
        .getByRole(...named("button", NEW_GRIMOIRE_COPY.next))
        .click();
    },
  },
  { name: "a quest", path: QUEST_PATH, render: grimoirePage },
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
    name: "a quest with its panel open",
    path: QUEST_PATH,
    render: grimoirePage,
    open: async (): Promise<void> => {
      await grimoirePanel.open();
      await page.getByRole(...named("button", TIMER_COPY.start)).click();
    },
  },
  {
    name: "a quest's Members",
    path: QUEST_PATH,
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
    name: "a quest with its title editor open",
    path: QUEST_PATH,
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
