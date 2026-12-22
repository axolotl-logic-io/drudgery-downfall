// The phone checks' pages of Quests and of one quest, with its essays, for
// PHONE_PAGES (phone-pages-test-kit.tsx).

import type { JSX } from "react";
import { vi } from "vitest";
import { page } from "vitest/browser";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import { GRIMOIRE_COPY, NEW_GRIMOIRE_COPY } from "@/copy/grimoires.ts";
import { TIMER_COPY } from "@/copy/timer.ts";
import { NODE_ID } from "@/domain/essays/outline.ts";
import type { GrimoirePeople } from "@/domain/grimoires/membership.ts";
import { PASSAGE_ID, type Passage } from "@/domain/passages/passage.ts";
import {
  readEssayExport,
  readEssayOutline,
  readParagraphEditor,
} from "@/server/db/features/essays/essay-reads.ts";
import { readGrimoireEntries } from "@/server/db/features/grimoires/grimoire-index-reads.ts";
import { readGrimoirePins } from "@/server/db/features/grimoires/grimoire-pin-reads.ts";
import { getGrimoire } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { listGrimoirePeople } from "@/server/db/features/grimoires/membership-reads.ts";
import { readActivityNow } from "@/server/db/features/health/health-reads.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { grimoireIdFixture, userIdFixture } from "../../support/id-fixtures.ts";
import { grimoirePanel } from "../../support/parts/grimoire-panel/browser.ts";
import { named } from "../../support/stable/named.ts";
import { SIGNED_IN_USER } from "../auth/current-user-test-kit.ts";
import { mockGrimoireOverview } from "../grimoires/grimoire-overview-fixtures.ts";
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
    vi.mocked(readGrimoirePins).mockResolvedValue([]);
    vi.mocked(readGrimoireEntries).mockResolvedValue([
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
    ]);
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
      vi.mocked(getGrimoire).mockResolvedValue({
        ...FOX_GRIMOIRE,
        name: LONG_GRIMOIRE_NAME,
      });
      vi.mocked(listGrimoirePeople).mockResolvedValue(GRIMOIRE_PEOPLE);
      vi.mocked(readActivityNow).mockResolvedValue(MABEL_ACTIVITY);
      mockGrimoireOverview();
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

const PARAGRAPH = NODE_ID.parse(crypto.randomUUID());

// A page of ESSAY, with what setup adds to its quest's reads.
function essayPage(
  name: string,
  setup: () => void,
  search: { readonly paragraph?: string; readonly exporting?: string } = {},
): PhonePage {
  return {
    name,
    path: QUEST_PATH,
    section: ESSAY.id,
    render: grimoirePageFor(ESSAY.id, {
      setup: () => {
        vi.mocked(readPassages).mockResolvedValue([ESSAY]);
        setup();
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
  essayPage("an essay with an outline", () => {
    vi.mocked(readEssayOutline).mockResolvedValue({
      nodes: [
        {
          id: NODE_ID.parse(crypto.randomUUID()),
          parentId: null,
          kind: "section",
          name: LONG_GRIMOIRE_NAME,
        },
      ],
      lastEdited: undefined,
      wordGoal: 2000,
    });
  }),
  essayPage(
    "an essay's paragraph editor",
    () => {
      const current = {
        id: PARAGRAPH,
        section: LONG_GRIMOIRE_NAME,
        text: LONG_GRIMOIRE_NAME,
        version: 0,
        citations: [],
      };
      vi.mocked(readParagraphEditor).mockResolvedValue({
        paragraphs: [current],
        current,
        index: 0,
        section: current.section,
        sectionId: null,
        sections: [],
        canJoin: false,
        collections: [],
      });
    },
    { paragraph: PARAGRAPH },
  ),
  essayPage(
    "an essay's Export page",
    () => {
      vi.mocked(readEssayExport).mockResolvedValue({
        title: LONG_GRIMOIRE_NAME,
        body: [{ id: PARAGRAPH, kind: "paragraph", text: LONG_GRIMOIRE_NAME }],
        omitted: [LONG_GRIMOIRE_NAME],
        worksCited: [],
      });
    },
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
    render: grimoirePageFor("members"),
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
