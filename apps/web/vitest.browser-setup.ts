// The browser tests (*.browser.test.tsx) render with the site's stylesheet,
// Tailwind utilities included, as the root layout does.
import { createElement, type ReactNode } from "react";
import { beforeEach, vi } from "vitest";
import { DEFAULT_THEME_ATTRIBUTES } from "@/shared/themes/theme-choice.ts";
import "./src/app/globals.css";

vi.mock(import("vitest-browser-react"), async (importOriginal) => {
  const [browser, { NotificationProvider }] = await Promise.all([
    importOriginal(),
    import("@/components/features/site/notification.tsx"),
  ]);
  return {
    ...browser,
    render: (
      ui: ReactNode,
      options?: Parameters<typeof browser.render>[1],
    ): ReturnType<typeof browser.render> => {
      const Inner = options?.wrapper;
      function Wrapper({
        children,
      }: {
        readonly children: ReactNode;
      }): ReactNode {
        let content = children;
        if (Inner !== undefined) {
          content = createElement(Inner, null, children);
        }
        return createElement(NotificationProvider, null, content);
      }
      return browser.render(ui, { ...options, wrapper: Wrapper });
    },
  };
});

// Server Actions are RPC boundaries in the site. Keep their server imports
// out of browser component tests. Every action's default throws, naming
// it, so a test that reaches an action supplies its own answer, in the test
// or its beforeEach, rather than passing on a silent default. Only the two
// that a page calls as it opens answer: readPassageSchedulesAction and
// prepareGrimoiresLifeAction. Each test starts from these defaults again
// (vitest.config.mts).
function unmocked(name: string): () => never {
  return (): never => {
    throw new Error(`Mock ${name} in this test`);
  };
}

vi.mock(import("@/server/db/features/schedules/schedule-reads.ts"), () => ({
  readScheduleHeader: vi.fn(() => Promise.resolve(undefined)),
  readTodaySchedules: vi.fn(() =>
    Promise.resolve({ today: "2026-12-18", passages: [] }),
  ),
}));

// Passage settings read their schedules when they open.
vi.mock(import("@/actions/schedules/schedule-actions.ts"), () => ({
  readPassageSchedulesAction: vi.fn(() =>
    Promise.resolve({ ok: true as const, schedules: [] }),
  ),
  savePassageScheduleAction: vi.fn(unmocked("save passage schedule")),
  removePassageScheduleAction: vi.fn(unmocked("remove passage schedule")),
}));

vi.mock(import("@/actions/grimoires/grimoire-actions.ts"), () => ({
  changeGrimoireStatusAction: vi.fn(unmocked("changeGrimoireStatusAction")),
  startGrimoireAction: vi.fn(unmocked("startGrimoireAction")),
}));

vi.mock(import("@/actions/grimoires/rename-grimoire-action.ts"), () => ({
  renameGrimoireAction: vi.fn(unmocked("renameGrimoireAction")),
}));

// Home and quest panels read the same health and fight replay.
vi.mock(
  import("@/server/db/features/health/health-reads.ts"),
  () => import("./test/component-integration/health/health-reads-test-kit.ts"),
);

vi.mock(import("@/actions/fights/fight-actions.ts"), () => ({
  changeFightAction: vi.fn(unmocked("changeFightAction")),
}));

// Vitest shows each test file's page in an iframe on its own runner page.
// As an inline box, the iframe leaves a few pixels below it, so the runner
// page is that much taller than the window. A test's scrollIntoView() or
// focus() then scrolls the runner page too, and the offset lasts into later
// tests and files, pushing what is pinned to the top of the window above it
// by those pixels (#624). As a block, the iframe fills the runner page
// exactly, which then can't scroll.
const RUNNER_STYLE_ID = "vitest-tester-frame-fills-page";
function keepRunnerPageStill(): void {
  const runner = window.parent.document;
  if (
    runner === document ||
    runner.querySelector(`#${RUNNER_STYLE_ID}`) !== null
  ) {
    return;
  }
  const style = runner.createElement("style");
  style.id = RUNNER_STYLE_ID;
  style.textContent = "iframe[data-vitest] { display: block; }";
  runner.head.append(style);
}

// The site's sound effects play muted, so a test that crosses a timer
// period or earns experience makes no sound. Muted, a sound
// still plays, or is refused, as it would be aloud, and listenForSounds
// (test/support/sound-test-kit.ts) still hears it. This is a wrapper rather
// than a spy so that restoring mocks between tests leaves it in place.
const mediaPlay: unknown = Object.getOwnPropertyDescriptor(
  HTMLMediaElement.prototype,
  "play",
)?.value;
function isMediaPlay(value: unknown): value is HTMLMediaElement["play"] {
  return typeof value === "function";
}
HTMLMediaElement.prototype.play = function play(
  this: HTMLMediaElement,
): Promise<void> {
  this.muted = true;
  if (!isMediaPlay(mediaPlay)) {
    throw new Error("The browser does not implement HTMLMediaElement.play");
  }
  return mediaPlay.call(this);
};

beforeEach(() => {
  // Component tests skip RootLayout, which supplies these theme tokens.
  for (const [name, value] of Object.entries(DEFAULT_THEME_ATTRIBUTES)) {
    document.documentElement.setAttribute(name, value);
  }
  keepRunnerPageStill();
  localStorage.clear();
  sessionStorage.clear();
});

vi.mock(import("@/actions/timer/current-timer-actions.ts"), () => ({
  startCurrentTimerAction: vi.fn(unmocked("startCurrentTimerAction")),
}));

vi.mock(import("@/actions/timer/sprint-action.ts"), () => ({
  readSprintWordsAction: vi.fn(unmocked("readSprintWordsAction")),
}));

// Quests and a quest's Members tab reach these. Tests of membership flows
// supply their own results; by default a quest shows no Members tab, the
// user has no pending invitations, and no emailed link is an invitation's.
vi.mock(import("@/actions/grimoires/membership-actions.ts"), () => ({
  inviteToGrimoireAction: vi.fn(unmocked("inviteToGrimoireAction")),
  removeFromGrimoireAction: vi.fn(unmocked("removeFromGrimoireAction")),
  answerInvitationAction: vi.fn(unmocked("answerInvitationAction")),
}));

vi.mock(import("@/server/db/features/grimoires/membership-reads.ts"), () => ({
  listGrimoirePeople: vi.fn(() => Promise.resolve(undefined)),
  listPendingGrimoires: vi.fn(() => Promise.resolve([])),
  readInvitationLink: vi.fn(() => Promise.resolve(undefined)),
}));

vi.mock(import("@/server/db/features/passages/passage-reads.ts"), () => {
  const readPassages = vi.fn<
    typeof import("@/server/db/features/passages/passage-reads.ts").readPassages
  >(() => Promise.resolve([]));
  return {
    readPassages,
    readGrimoirePassage: vi.fn(async (user, questId, listId) =>
      (await readPassages(user, questId)).find(({ id }) => id === listId),
    ),
  };
});

vi.mock(import("@/actions/passages/passage-pin-actions.ts"), () => ({
  changePassagePinAction: vi.fn(unmocked("changePassagePinAction")),
}));

vi.mock(import("@/server/db/features/passages/passage-move-reads.ts"), () => ({
  readMoveGrimoires: vi.fn(() => Promise.resolve([])),
}));

vi.mock(import("@/actions/passages/passage-actions.ts"), () => ({
  savePassageAction: vi.fn(unmocked("savePassageAction")),
}));

vi.mock(import("@/server/db/features/passages/task-reads.ts"), () => ({
  readGrimoireTasks: vi.fn(() => Promise.resolve(new Map())),
  readTasksNow: vi.fn(() => Promise.resolve([])),
}));

vi.mock(import("@/actions/passages/task-actions.ts"), () => ({
  changeTaskAction: vi.fn(unmocked("changeTaskAction")),
}));

vi.mock(import("@/actions/passages/quick-add-actions.ts"), () => ({
  listQuickAddGrimoires: vi.fn(unmocked("listQuickAddGrimoires")),
  saveQuickAdd: vi.fn(unmocked("saveQuickAdd")),
}));

vi.mock(import("@/actions/streaks/streak-actions.ts"), () => ({
  markTaskPeriodAction: vi.fn(unmocked("markTaskPeriodAction")),
}));
vi.mock(import("@/server/db/features/streaks/streak-add-reads.ts"), () => ({
  readStreakTaskPassages: vi.fn(() =>
    Promise.resolve({ choices: [], defaults: {} }),
  ),
}));

vi.mock(import("@/server/db/features/streaks/streak-reads.ts"), () => ({
  readStreakGrimoires: vi.fn(() => Promise.resolve([])),
}));

vi.mock(import("@/actions/tallies/tally-actions.ts"), () => ({
  incrementTallyAction: vi.fn(unmocked("incrementTallyAction")),
  setTallyDayAction: vi.fn(unmocked("setTallyDayAction")),
}));
vi.mock(import("@/server/db/features/tallies/tally-reads.ts"), () => ({
  readGrimoireTallies: vi.fn(() => Promise.resolve(undefined)),
}));

// Quests reads these. Tests of the page supply their own answers; by
// default the user has no quests and no task matches, and
// the page counts its words to the test's own time.
vi.mock(
  import("@/server/db/features/grimoires/grimoire-index-reads.ts"),
  () => ({
    readGrimoireEntries: vi.fn(() => Promise.resolve([])),
    readGrimoiresTime: vi.fn(() => Promise.resolve(new Date())),
  }),
);
vi.mock(import("@/actions/grimoires/grimoire-pin-actions.ts"), () => ({
  prepareGrimoiresLifeAction: vi.fn(() => Promise.resolve()),
}));
vi.mock(
  import("@/server/db/features/grimoires/grimoire-search-reads.ts"),
  () => ({
    searchGrimoires: vi.fn(() =>
      Promise.resolve({ grimoires: [], passages: [] }),
    ),
  }),
);
vi.mock(import("@/server/db/features/grimoires/grimoire-pin-reads.ts"), () => ({
  readGrimoirePins: vi.fn(() => Promise.resolve([])),
}));

// Home reads the user's pinned sections. Page tests show every section, in
// a row of its own.
vi.mock(import("@/server/db/features/home/home-pin-reads.ts"), async () => {
  const { EVERY_HOME_PIN } = await import(
    "./test/support/home-pins-test-kit.ts"
  );
  return {
    readHomePins: vi.fn(() => Promise.resolve(EVERY_HOME_PIN)),
  };
});
vi.mock(import("@/actions/home/home-pin-actions.ts"), () => ({
  changeHomePinAction: vi.fn(unmocked("changeHomePinAction")),
}));

// A quest's page reads its Zotero Collection lists and Zotero setup. Tests
// of those pages supply their own answers; by default a quest has no
// Zotero Collection lists and the user hasn't connected Zotero.
vi.mock(import("@/server/db/features/zotero/zotero-passage-reads.ts"), () => ({
  readGrimoireZoteroReferences: vi.fn(() => Promise.resolve(new Map())),
  readZoteroPassage: vi.fn(() => Promise.resolve(undefined)),
}));
vi.mock(import("@/server/zotero/zotero-connection-reads.ts"), () => ({
  readZoteroSetup: vi.fn(() =>
    Promise.resolve({ kind: "not-connected" as const }),
  ),
}));
vi.mock(import("@/actions/zotero/zotero-actions.ts"), () => ({
  changeZoteroReferenceAction: vi.fn(unmocked("changeZoteroReferenceAction")),
  discardZoteroChangesAction: vi.fn(unmocked("discardZoteroChangesAction")),
  saveZoteroNoteAction: vi.fn(unmocked("saveZoteroNoteAction")),
  removeZoteroPassageAction: vi.fn(unmocked("removeZoteroPassageAction")),
  syncZoteroPassageAction: vi.fn(unmocked("syncZoteroPassageAction")),
}));

vi.mock(import("@/actions/zotero/zotero-setup-actions.ts"), () => ({
  connectZoteroAction: vi.fn(unmocked("connectZoteroAction")),
  createZoteroPassageAction: vi.fn(unmocked("createZoteroPassageAction")),
  disconnectZoteroAction: vi.fn(unmocked("disconnectZoteroAction")),
  saveZoteroPassageSettingsAction: vi.fn(
    unmocked("saveZoteroPassageSettingsAction"),
  ),
}));

vi.mock(import("@/server/db/features/essays/essay-reads.ts"), () => ({
  readEssayExport: vi.fn(),
  readEssayOutline: vi.fn(),
  readParagraphEditor: vi.fn(),
}));

vi.mock(import("@/server/db/features/essays/essay-summary-reads.ts"), () => ({
  readEssaySummaries: vi.fn(() => Promise.resolve(new Map())),
}));

vi.mock(import("@/server/db/features/essays/essay-note-reads.ts"), () => ({
  readEssayNotes: vi.fn(() => Promise.resolve([])),
}));

vi.mock(import("@/server/db/features/essays/essay-word-reads.ts"), () => ({
  readEssayTools: vi.fn(() => Promise.resolve(undefined)),
}));

vi.mock(import("@/actions/essays/essay-actions.ts"), () => ({
  changeOutlineAction: vi.fn(unmocked("changeOutlineAction")),
  removeEssayAction: vi.fn(unmocked("removeEssayAction")),
  saveEssayNoteAction: vi.fn(unmocked("saveEssayNoteAction")),
  saveParagraphAction: vi.fn(unmocked("saveParagraphAction")),
}));
