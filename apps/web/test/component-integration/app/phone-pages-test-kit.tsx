import { readLibraryPins } from "@/library/library-pin-reads.ts";
// Every page of the site, as the phone checks render it
// (phone-pages.touch.browser.test.tsx): each page's components, from fixed
// data, in the site's frame. A new page gets an entry in
// PHONE_PAGES. The test file mocks the stores and actions these pages read,
// and current-user.ts with current-user-test-kit.ts, so each entry sets the
// stores' answers through vi.mocked and signs in or out.

import type { JSX } from "react";
import { vi } from "vitest";
import { page } from "vitest/browser";
import { readSignInLinkUser } from "@/accounts/sign-in-links.ts";
import BadlandsPage from "@/app/badlands/page.tsx";
import CreditsPage from "@/app/credits/page.tsx";
import SignInLinkPage from "@/app/login/link/page.tsx";
import LoginPage from "@/app/login/page.tsx";
import HomePage from "@/app/page.tsx";
import ProfilePage from "@/app/profile/page.tsx";
import QuestsPage from "@/app/quests/page.tsx";
import SettingsPage from "@/app/settings/page.tsx";
import SignUpPage from "@/app/signup/page.tsx";
import TimerPage from "@/app/timer/[work]/[break]/[start]/page.tsx";
import CurrentTimerPage from "@/app/timer/page.tsx";
import TimerSetupPage from "@/app/timer/setup/page.tsx";
import { SharedTimerPage } from "@/components/timer/shared-timer-page.tsx";
import {
  readEssayExport,
  readEssayOutline,
  readParagraphEditor,
} from "@/essays/essay-store.ts";
import { NODE_ID } from "@/essays/outline.ts";
import { readActivityNow } from "@/health/health-store.ts";
import { readComingUp, readDateLists } from "@/lists/date-store.ts";
import { LIST_ID } from "@/lists/list.ts";
import { LIST_ITEM_ID } from "@/lists/list-item.ts";
import { type List, readLists } from "@/lists/list-store.ts";
import {
  listQuestPeople,
  type QuestPeople,
} from "@/quests/membership-store.ts";
import { readQuestEntries } from "@/quests/quest-index-store.ts";
import { getQuest, listQuests } from "@/quests/store.ts";
import { QuestContent } from "@/server/views/quests/quest-page.tsx";
import { readStreakTaskLists } from "@/streaks/streak-add-store.ts";
import { readStreakQuests } from "@/streaks/streak-store.ts";
import { NEW_QUEST_COPY, QUEST_COPY } from "@/ui/copy/quests.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";
import { questIdFixture, userIdFixture } from "../../support/id-fixtures.ts";
import { questPanel } from "../../support/parts/quest-panel/browser.ts";
import { named } from "../../support/stable/named.ts";
import {
  SIGNED_IN_USER,
  signInAs,
  signOut,
} from "../auth/current-user-test-kit.ts";
import { MABEL_ACTIVITY } from "../health/health-store-test-kit.ts";
import { mockQuestOverview } from "../quests/quest-overview-fixtures.ts";
import { STREAK_QUEST } from "../streaks/streak-quest-fixtures.ts";
import { FOX_QUEST } from "./page-fixtures.ts";
import { LINK_USER } from "./phone-pages-fixtures.ts";

// One page as the phone checks render it.

interface PhonePage {
  readonly wrappedTabRowsAt320?: readonly string[];
  readonly name: string;
  // Sets the page's data, signs in or out, and returns its content.
  readonly render: () => Promise<JSX.Element>;
  // The page's path, which the header slot builds its trail band from, for
  // a signed-in page with a place in the site.
  readonly path?: readonly string[];
  // The names of buttons laid out only once on screen, which the check
  // waits for and then checks it measured.
  readonly laidOutWhenShown?: readonly string[];
  // Opens what the page shows only on request, such as a dialog, once the
  // page has loaded and before the check measures it.
  readonly open?: () => Promise<void>;
}

// A sign-in link's token, in the shape links have.
const LONG_QUEST_NAME_REPEATS = 40;
const LONG_QUEST_NAME = "Unbroken".repeat(LONG_QUEST_NAME_REPEATS);
const LINK_TOKEN = "Ab3_-Ab3_-Ab3_-Ab3_-Ab3_-Ab3_-Ab3_-Ab3_-Ab3";
const NO_PARAMS: Promise<Record<string, never>> = Promise.resolve({});
const QUEST_PARAMS = Promise.resolve({ questId: FOX_QUEST.id });
// The quest's people, with a member and an invitation whose names run long.
const QUEST_PEOPLE: QuestPeople = {
  owner: { id: SIGNED_IN_USER.id, displayName: "Morgan" },
  members: [
    {
      id: userIdFixture(),
      displayName: "Raewyn".repeat(LONG_QUEST_NAME_REPEATS),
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
const QUESTS_PATH = ["quests"] as const;
const QUEST_PATH = ["quests", FOX_QUEST.id] as const;

// A page signed out, as a visitor sees it.
function signedOut(content: () => JSX.Element): () => Promise<JSX.Element> {
  return (): Promise<JSX.Element> => {
    signOut();
    return Promise.resolve(content());
  };
}

// A sign-in link's page, for a link that readSignInLinkUser finds or not.
function linkPage(
  user: typeof LINK_USER | undefined,
): () => Promise<JSX.Element> {
  return async (): Promise<JSX.Element> => {
    signOut();
    vi.mocked(readSignInLinkUser).mockResolvedValue(user);
    return await SignInLinkPage({
      params: NO_PARAMS,
      searchParams: Promise.resolve({ token: LINK_TOKEN }),
    });
  };
}

// A signed-in page with its test data.
function signedInPage(
  setUp: () => void,
  content: () => JSX.Element | Promise<JSX.Element>,
): () => Promise<JSX.Element> {
  return async (): Promise<JSX.Element> => {
    signInAs(SIGNED_IN_USER);
    setUp();
    return await content();
  };
}

// Leaves the stores as they are.
function noData(): void {
  // Nothing to set up.
}

// The Quests page, with Life, pinned, renamed to a long name, and one
// shared quest under a long name.
const questsPage = signedInPage(
  () => {
    vi.mocked(readLibraryPins).mockResolvedValue([]);
    vi.mocked(readQuestEntries).mockResolvedValue([
      {
        quest: {
          ...FOX_QUEST,
          id: questIdFixture(),
          name: LONG_QUEST_NAME,
          life: true,
        },
        lastActive: FOX_QUEST.createdAt,
        openTasks: 3,
        listCount: 3,
      },
      {
        quest: {
          ...FOX_QUEST,
          name: LONG_QUEST_NAME,
          sharing: { kind: "joined", owner: "Rowan Hollingsworth-Abernathy" },
        },
        lastActive: FOX_QUEST.createdAt,
        openTasks: 12,
        listCount: 2,
      },
    ]);
  },
  () => QuestsPage({ params: NO_PARAMS, searchParams: NO_PARAMS }),
);

// A quest's page, as its owner sees it.
function questPageFor(
  section = "overview",
  {
    taskCount = 0,
    setup = noData,
    paragraph,
    exporting,
  }: {
    readonly taskCount?: number;
    readonly setup?: () => void;
    readonly paragraph?: string;
    readonly exporting?: string;
  } = {},
): () => Promise<JSX.Element> {
  return signedInPage(
    () => {
      vi.mocked(getQuest).mockResolvedValue({
        ...FOX_QUEST,
        name: LONG_QUEST_NAME,
      });
      vi.mocked(listQuests).mockResolvedValue([FOX_QUEST]);
      vi.mocked(listQuestPeople).mockResolvedValue(QUEST_PEOPLE);
      vi.mocked(readActivityNow).mockResolvedValue({
        ...MABEL_ACTIVITY,
        questFightWork: new Map([
          [FOX_QUEST.id, { recurring: taskCount, oneOff: 0, words: 0 }],
        ]),
      });
      mockQuestOverview();
      setup();
    },
    () =>
      QuestContent({
        params: QUEST_PARAMS,
        searchParams: Promise.resolve({
          section,
          paragraph,
          export: exporting,
        }),
      }),
  );
}

const questPage = questPageFor();

const ESSAY: List = {
  id: LIST_ID.parse(crypto.randomUUID()),
  type: "essay",
  name: LONG_QUEST_NAME,
  position: 0,
  version: 0,
};

const PARAGRAPH = NODE_ID.parse(crypto.randomUUID());

const PHONE_PAGES: readonly PhonePage[] = [
  {
    name: "Home, with a quest's streaks and dates coming up",
    path: [],
    render: signedInPage(
      () => {
        vi.mocked(readComingUp).mockResolvedValue([
          {
            id: LIST_ITEM_ID.parse("6a1d4f8b-2c5e-4a9d-8b3f-7e0c2d5a9b4e"),
            listId: LIST_ID.parse("8c3e6a0d-4f7b-4c1e-9d5a-2b8f4e6c0a3d"),
            text: LONG_QUEST_NAME,
            day: "2026-12-03",
            today: "2026-11-30",
            quest: { ...STREAK_QUEST.quest, name: LONG_QUEST_NAME },
          },
        ]);
        vi.mocked(readStreakTaskLists).mockResolvedValue({
          choices: [],
          defaults: {},
        });
        vi.mocked(readDateLists).mockResolvedValue({
          choices: [],
          defaultList: undefined,
        });
        vi.mocked(readStreakQuests).mockResolvedValue([
          {
            ...STREAK_QUEST,
            quest: { ...STREAK_QUEST.quest, name: LONG_QUEST_NAME },
          },
        ]);
      },
      () => HomePage(),
    ),
  },
  {
    name: "the Badlands, with monsters within reach",
    path: ["badlands"],
    render: signedInPage(
      () => {
        vi.mocked(readActivityNow).mockResolvedValue({
          ...MABEL_ACTIVITY,
          fight: undefined,
          atStake: [],
        });
      },
      () => BadlandsPage({ params: NO_PARAMS, searchParams: NO_PARAMS }),
    ),
  },
  { name: "the Credits page", render: signedOut(CreditsPage) },
  { name: "the sign-in page", render: signedOut(LoginPage) },
  { name: "the sign-up page", render: signedOut(SignUpPage) },
  { name: "a sign-in link's page", render: linkPage(LINK_USER) },
  { name: "an expired sign-in link's page", render: linkPage(undefined) },
  { name: "the Library", path: QUESTS_PATH, render: questsPage },
  {
    name: "the Template step of New quest",
    path: QUESTS_PATH,
    render: questsPage,
    open: async (): Promise<void> => {
      await page.getByRole(...named("button", NEW_QUEST_COPY.open)).click();
      await page
        .getByRole(...named("dialog", NEW_QUEST_COPY.title))
        .findElement();
    },
  },
  {
    name: "the Details step of New quest",
    path: QUESTS_PATH,
    render: questsPage,
    open: async (): Promise<void> => {
      await page.getByRole(...named("button", NEW_QUEST_COPY.open)).click();
      await page
        .getByRole(...named("dialog", NEW_QUEST_COPY.title))
        .getByRole(...named("button", NEW_QUEST_COPY.next))
        .click();
    },
  },
  { name: "a quest", path: QUEST_PATH, render: questPage },
  {
    name: "an essay with an outline",
    path: QUEST_PATH,
    render: questPageFor(ESSAY.id, {
      setup: () => {
        vi.mocked(readLists).mockResolvedValue([ESSAY]);
        vi.mocked(readEssayOutline).mockResolvedValue({
          nodes: [
            {
              id: NODE_ID.parse(crypto.randomUUID()),
              parentId: null,
              kind: "topic",
              name: LONG_QUEST_NAME,
            },
          ],
          lastEdited: undefined,
        });
      },
    }),
  },
  {
    name: "an essay's paragraph editor",
    path: QUEST_PATH,
    render: questPageFor(ESSAY.id, {
      setup: () => {
        vi.mocked(readLists).mockResolvedValue([ESSAY]);
        const current = {
          id: PARAGRAPH,
          topic: LONG_QUEST_NAME,
          text: LONG_QUEST_NAME,
          version: 0,
          citations: [],
        };
        vi.mocked(readParagraphEditor).mockResolvedValue({
          paragraphs: [current],
          current,
          index: 0,
          topic: current.topic,
          topicId: null,
          topics: [],
          canJoin: false,
          collections: [],
        });
      },
      paragraph: PARAGRAPH,
    }),
  },
  {
    name: "an essay's Export page",
    path: QUEST_PATH,
    render: questPageFor(ESSAY.id, {
      setup: () => {
        vi.mocked(readLists).mockResolvedValue([ESSAY]);
        vi.mocked(readEssayExport).mockResolvedValue({
          title: LONG_QUEST_NAME,
          body: [{ id: PARAGRAPH, kind: "paragraph", text: LONG_QUEST_NAME }],
          omitted: [LONG_QUEST_NAME],
          worksCited: [],
        });
      },
      exporting: "1",
    }),
  },
  {
    name: "a quest with its panel open",
    path: QUEST_PATH,
    render: questPage,
    open: async (): Promise<void> => {
      await questPanel.open();
      await page.getByRole(...named("button", TIMER_COPY.start)).click();
    },
  },
  {
    name: "a quest's Members",
    path: QUEST_PATH,
    render: questPageFor("members"),
  },
  {
    name: "a quest with its title editor open",
    path: QUEST_PATH,
    render: questPage,
    open: async (): Promise<void> => {
      await page.getByRole(...named("button", QUEST_COPY.settings)).click();
      await page
        .getByRole(...named("textbox", QUEST_COPY.titleLabel))
        .findElement();
    },
  },
  {
    name: "the Timer before the first start",
    path: ["timer"],
    render: signedInPage(noData, CurrentTimerPage),
  },
  {
    name: "the Timer's setup",
    path: ["timer", "setup"],
    render: signedInPage(noData, TimerSetupPage),
  },
  {
    name: "a shared timer",
    path: ["timer", "user", SIGNED_IN_USER.id],
    render: signedOut(() => (
      <SharedTimerPage
        account={SIGNED_IN_USER.id}
        initial={{ workMinutes: 120, breakMinutes: 60, startMs: 0 }}
        theme={undefined}
      />
    )),
  },
  {
    name: "a running timer",
    path: ["timer", "120", "60", "0"],
    render: signedInPage(noData, () =>
      TimerPage({
        params: Promise.resolve({ work: "120", break: "60", start: "0" }),
        searchParams: NO_PARAMS,
      }),
    ),
    open: async (): Promise<void> => {
      await page
        .getByRole(...named("timer", TIMER_COPY.remainingLabel))
        .findElement();
    },
  },

  {
    name: "the Profile page",
    path: ["profile"],
    render: signedInPage(noData, ProfilePage),
  },
  {
    name: "the Settings page",
    path: ["settings"],
    render: signedInPage(noData, SettingsPage),
  },
];

export type { PhonePage };
export { PHONE_PAGES };
