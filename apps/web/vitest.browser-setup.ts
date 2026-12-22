// The browser tests (*.browser.test.tsx) render with the site's stylesheet,
// Tailwind utilities included, as the root layout does.
import { createElement, type ReactNode } from "react";
import { beforeEach, vi } from "vitest";
import type * as EssayActions from "@/actions/essays/essay-actions.ts";
import type * as MembershipActions from "@/actions/grimoires/membership-actions.ts";
import type * as ScheduleActions from "@/actions/schedules/schedule-actions.ts";
import type * as SprintAction from "@/actions/timer/sprint-action.ts";
import type * as ZoteroActions from "@/actions/zotero/zotero-actions.ts";
import type * as EssayNoteReads from "@/server/db/features/essays/essay-note-reads.ts";
import type * as EssayReads from "@/server/db/features/essays/essay-reads.ts";
import type * as EssayWordReads from "@/server/db/features/essays/essay-word-reads.ts";
import type * as GrimoireIndexStore from "@/server/db/features/grimoires/grimoire-index-store.ts";
import type * as MembershipReads from "@/server/db/features/grimoires/membership-reads.ts";
import type * as TaskReads from "@/server/db/features/passages/task-reads.ts";
import type * as ScheduleReads from "@/server/db/features/schedules/schedule-reads.ts";
import type * as StreakReads from "@/server/db/features/streaks/streak-reads.ts";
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
// or its beforeEach, rather than passing on a silent default. Each test
// starts from these defaults again (vitest.config.mts).
function unmocked(name: string): () => never {
  return (): never => {
    throw new Error(`Mock ${name} in this test`);
  };
}

vi.mock(import("@/server/db/features/schedules/schedule-reads.ts"), () => ({
  readScheduleHeader: vi.fn<typeof ScheduleReads.readScheduleHeader>(() =>
    Promise.resolve(undefined),
  ),
  readTodaySchedules: vi.fn<typeof ScheduleReads.readTodaySchedules>(() =>
    Promise.resolve({ today: "2026-12-18", passages: [] }),
  ),
}));

// Passage settings read their schedules when they open.
vi.mock(import("@/actions/schedules/schedule-actions.ts"), () => ({
  readPassageSchedulesAction: vi.fn<
    typeof ScheduleActions.readPassageSchedulesAction
  >(() => Promise.resolve({ ok: true, schedules: [] })),
  savePassageScheduleAction: vi.fn<
    typeof ScheduleActions.savePassageScheduleAction
  >(unmocked("save passage schedule")),
  removePassageScheduleAction: vi.fn<
    typeof ScheduleActions.removePassageScheduleAction
  >(unmocked("remove passage schedule")),
}));

vi.mock(import("@/actions/grimoires/grimoire-actions.ts"), () => ({
  changeGrimoireStatusAction: vi.fn<
    typeof import("@/actions/grimoires/grimoire-actions.ts").changeGrimoireStatusAction
  >(unmocked("changeQuestStatusAction")),
  startGrimoireAction: vi.fn<
    typeof import("@/actions/grimoires/grimoire-actions.ts").startGrimoireAction
  >(unmocked("startQuestAction")),
}));

vi.mock(import("@/actions/grimoires/rename-grimoire-action.ts"), () => ({
  renameGrimoireAction: vi.fn<
    typeof import("@/actions/grimoires/rename-grimoire-action.ts").renameGrimoireAction
  >(unmocked("renameQuestAction")),
}));

// Home and quest panels read the same health and fight replay.
vi.mock(
  import("@/server/db/features/health/health-reads.ts"),
  () => import("./test/component-integration/health/health-reads-test-kit.ts"),
);

vi.mock(import("@/actions/fights/fight-actions.ts"), () => ({
  changeFightAction: vi.fn<
    typeof import("@/actions/fights/fight-actions.ts").changeFightAction
  >(unmocked("changeFightAction")),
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

// The site panel's Quick Note dialog and a quest's Quick Notes tab reach these
// from every signed-in page. Tests of those flows supply their own results.

vi.mock(import("@/actions/timer/current-timer-actions.ts"), () => ({
  startCurrentTimerAction:
    vi.fn<
      typeof import("@/actions/timer/current-timer-actions.ts").startCurrentTimerAction
    >(),
}));

vi.mock(import("@/actions/timer/sprint-action.ts"), () => ({
  readSprintWordsAction: vi.fn<typeof SprintAction.readSprintWordsAction>(
    unmocked("readSprintWordsAction"),
  ),
}));

// Quests and a quest's Members tab reach these. Tests of membership flows
// supply their own results; by default a quest shows no Members tab, the
// user has no pending invitations, and no emailed link is an invitation's.
vi.mock(import("@/actions/grimoires/membership-actions.ts"), () => ({
  inviteToGrimoireAction: vi.fn<
    typeof MembershipActions.inviteToGrimoireAction
  >(unmocked("inviteToQuestAction")),
  removeFromGrimoireAction: vi.fn<
    typeof MembershipActions.removeFromGrimoireAction
  >(unmocked("removeFromQuestAction")),
  answerInvitationAction: vi.fn<
    typeof MembershipActions.answerInvitationAction
  >(unmocked("answerInvitationAction")),
}));

vi.mock(import("@/server/db/features/grimoires/membership-reads.ts"), () => ({
  listGrimoirePeople: vi.fn<typeof MembershipReads.listGrimoirePeople>(() =>
    Promise.resolve(undefined),
  ),
  listPendingGrimoires: vi.fn<typeof MembershipReads.listPendingGrimoires>(() =>
    Promise.resolve([]),
  ),
  readInvitationLink: vi.fn<typeof MembershipReads.readInvitationLink>(() =>
    Promise.resolve(undefined),
  ),
}));

vi.mock(import("@/server/db/features/passages/passage-reads.ts"), () => {
  const readPassages = vi.fn<
    typeof import("@/server/db/features/passages/passage-reads.ts").readPassages
  >(() => Promise.resolve([]));
  return {
    readPassages,
    readGrimoirePassage: vi.fn<
      typeof import("@/server/db/features/passages/passage-reads.ts").readGrimoirePassage
    >(async (user, questId, listId) =>
      (await readPassages(user, questId)).find(({ id }) => id === listId),
    ),
  };
});

vi.mock(import("@/server/db/features/passages/passage-pin-reads.ts"), () => ({
  readPassagePins: vi.fn<
    typeof import("@/server/db/features/passages/passage-pin-reads.ts").readPassagePins
  >(() => Promise.resolve([])),
}));

vi.mock(import("@/actions/passages/passage-pin-actions.ts"), () => ({
  pinPassageAction: vi.fn<
    typeof import("@/actions/passages/passage-pin-actions.ts").pinPassageAction
  >(unmocked("pinListAction")),
  placePinnedPassageAction: vi.fn<
    typeof import("@/actions/passages/passage-pin-actions.ts").placePinnedPassageAction
  >(unmocked("placePinnedListAction")),
}));

vi.mock(import("@/server/db/features/passages/passage-move-reads.ts"), () => ({
  readMoveGrimoires: vi.fn<
    typeof import("@/server/db/features/passages/passage-move-reads.ts").readMoveGrimoires
  >(() => Promise.resolve([])),
}));

vi.mock(import("@/actions/passages/passage-actions.ts"), () => ({
  savePassageAction: vi.fn<
    typeof import("@/actions/passages/passage-actions.ts").savePassageAction
  >(unmocked("saveListAction")),
}));

vi.mock(import("@/server/db/features/passages/task-reads.ts"), () => ({
  readTasks: vi.fn<typeof TaskReads.readTasks>(() => Promise.resolve([])),
  readTasksNow: vi.fn<typeof TaskReads.readTasksNow>(() => Promise.resolve([])),
}));

vi.mock(import("@/actions/passages/task-actions.ts"), () => ({
  changeTaskAction: vi.fn<
    typeof import("@/actions/passages/task-actions.ts").changeTaskAction
  >(unmocked("changeListItemAction")),
}));

vi.mock(import("@/actions/passages/quick-add-actions.ts"), () => ({
  listQuickAddGrimoires: vi.fn<
    typeof import("@/actions/passages/quick-add-actions.ts").listQuickAddGrimoires
  >(unmocked("listQuickAddQuests")),
  saveQuickAdd: vi.fn<
    typeof import("@/actions/passages/quick-add-actions.ts").saveQuickAdd
  >(unmocked("saveQuickAdd")),
}));

vi.mock(import("@/actions/streaks/streak-actions.ts"), () => ({
  markTaskPeriodAction: vi.fn<
    typeof import("@/actions/streaks/streak-actions.ts").markTaskPeriodAction
  >(unmocked("markTaskPeriodAction")),
}));
vi.mock(import("@/server/db/features/streaks/streak-add-reads.ts"), () => ({
  readStreakTaskPassages: vi.fn<
    typeof import("@/server/db/features/streaks/streak-add-reads.ts").readStreakTaskPassages
  >(() => Promise.resolve({ choices: [], defaults: {} })),
}));

vi.mock(import("@/server/db/features/streaks/streak-reads.ts"), () => ({
  readTaskHistory: vi.fn<typeof StreakReads.readTaskHistory>(() =>
    Promise.resolve(undefined),
  ),
  readRecurringTasks: vi.fn<typeof StreakReads.readRecurringTasks>(() =>
    Promise.resolve([]),
  ),
  readStreakGrimoires: vi.fn<typeof StreakReads.readStreakGrimoires>(() =>
    Promise.resolve([]),
  ),
}));

vi.mock(import("@/actions/tallies/tally-actions.ts"), () => ({
  incrementTallyAction: vi.fn<
    typeof import("@/actions/tallies/tally-actions.ts").incrementTallyAction
  >(unmocked("incrementTallyAction")),
  setTallyDayAction: vi.fn<
    typeof import("@/actions/tallies/tally-actions.ts").setTallyDayAction
  >(unmocked("setTallyDayAction")),
}));
vi.mock(import("@/server/db/features/tallies/tally-reads.ts"), () => ({
  readGrimoireTallies: vi.fn<
    typeof import("@/server/db/features/tallies/tally-reads.ts").readGrimoireTallies
  >(() => Promise.resolve(undefined)),
}));

// Quests reads these. Tests of the page supply their own answers; by
// default the user has no quests and no task matches, and
// the page counts its words to the test's own time.
vi.mock(
  import("@/server/db/features/grimoires/grimoire-index-store.ts"),
  () => ({
    readGrimoireEntries: vi.fn<typeof GrimoireIndexStore.readGrimoireEntries>(
      () => Promise.resolve([]),
    ),
    readGrimoiresTime: vi.fn<typeof GrimoireIndexStore.readGrimoiresTime>(() =>
      Promise.resolve(new Date()),
    ),
  }),
);
vi.mock(import("@/actions/grimoires/grimoire-pin-actions.ts"), () => ({
  prepareGrimoiresLifeAction: vi.fn<
    typeof import("@/actions/grimoires/grimoire-pin-actions.ts").prepareGrimoiresLifeAction
  >(() => Promise.resolve()),
}));
vi.mock(
  import("@/server/db/features/grimoires/grimoire-search-store.ts"),
  () => ({
    searchGrimoires: vi.fn<
      typeof import("@/server/db/features/grimoires/grimoire-search-store.ts").searchGrimoires
    >(() => Promise.resolve({ passages: [], tasks: [] })),
  }),
);
vi.mock(import("@/server/db/features/grimoires/grimoire-pin-reads.ts"), () => ({
  readGrimoirePins: vi.fn<
    typeof import("@/server/db/features/grimoires/grimoire-pin-reads.ts").readGrimoirePins
  >(() => Promise.resolve([])),
}));

// Home reads the user's pinned sections. Page tests show every section, in
// a row of its own.
vi.mock(import("@/server/db/features/home/home-pin-reads.ts"), async () => {
  const { EVERY_HOME_PIN } = await import(
    "./test/support/home-pins-test-kit.ts"
  );
  return {
    readHomePins: vi.fn<
      typeof import("@/server/db/features/home/home-pin-reads.ts").readHomePins
    >(() => Promise.resolve(EVERY_HOME_PIN)),
  };
});
vi.mock(import("@/actions/home/home-pin-actions.ts"), () => ({
  changeHomePinAction: vi.fn<
    typeof import("@/actions/home/home-pin-actions.ts").changeHomePinAction
  >(unmocked("changeHomePinAction")),
}));

// A quest's page reads its Zotero Collection lists and Zotero setup. Tests
// of those pages supply their own answers; by default a quest has no
// Zotero Collection lists and the user hasn't connected Zotero.
vi.mock(import("@/server/db/features/zotero/zotero-passage-reads.ts"), () => ({
  readZoteroPassage: vi.fn<
    typeof import("@/server/db/features/zotero/zotero-passage-reads.ts").readZoteroPassage
  >(() => Promise.resolve(undefined)),
  readZoteroReferences: vi.fn<
    typeof import("@/server/db/features/zotero/zotero-passage-reads.ts").readZoteroReferences
  >(() => Promise.resolve([])),
}));
vi.mock(import("@/server/zotero/zotero-connection-reads.ts"), () => ({
  readZoteroSetup: vi.fn<
    typeof import("@/server/zotero/zotero-connection-reads.ts").readZoteroSetup
  >(() => Promise.resolve({ kind: "not-connected" })),
}));
vi.mock(import("@/actions/zotero/zotero-actions.ts"), () => ({
  changeZoteroReferenceAction: vi.fn<
    typeof ZoteroActions.changeZoteroReferenceAction
  >(unmocked("changeZoteroReferenceAction")),
  connectZoteroAction: vi.fn<typeof ZoteroActions.connectZoteroAction>(
    unmocked("connectZoteroAction"),
  ),
  createZoteroPassageAction: vi.fn<
    typeof ZoteroActions.createZoteroPassageAction
  >(unmocked("createZoteroListAction")),
  discardZoteroChangesAction: vi.fn<
    typeof ZoteroActions.discardZoteroChangesAction
  >(unmocked("discardZoteroChangesAction")),
  disconnectZoteroAction: vi.fn<typeof ZoteroActions.disconnectZoteroAction>(
    unmocked("disconnectZoteroAction"),
  ),
  saveZoteroNoteAction: vi.fn<typeof ZoteroActions.saveZoteroNoteAction>(
    unmocked("saveZoteroNoteAction"),
  ),
  removeZoteroPassageAction: vi.fn<
    typeof ZoteroActions.removeZoteroPassageAction
  >(unmocked("removeZoteroListAction")),
  saveZoteroPassageSettingsAction: vi.fn<
    typeof ZoteroActions.saveZoteroPassageSettingsAction
  >(unmocked("saveZoteroListSettingsAction")),
  syncZoteroPassageAction: vi.fn<typeof ZoteroActions.syncZoteroPassageAction>(
    unmocked("syncZoteroListAction"),
  ),
}));

vi.mock(import("@/server/db/features/essays/essay-reads.ts"), () => ({
  readEssayExport: vi.fn<typeof EssayReads.readEssayExport>(),
  readEssayOutline: vi.fn<typeof EssayReads.readEssayOutline>(),
  readEssaySummary: vi.fn<typeof EssayReads.readEssaySummary>(),
  readParagraphEditor: vi.fn<typeof EssayReads.readParagraphEditor>(),
}));

vi.mock(import("@/server/db/features/essays/essay-note-reads.ts"), () => ({
  readEssayNotes: vi.fn<typeof EssayNoteReads.readEssayNotes>(() =>
    Promise.resolve([]),
  ),
}));

vi.mock(import("@/server/db/features/essays/essay-word-reads.ts"), () => ({
  readEssayTools: vi.fn<typeof EssayWordReads.readEssayTools>(() =>
    Promise.resolve(undefined),
  ),
}));

vi.mock(import("@/actions/essays/essay-actions.ts"), () => ({
  changeOutlineAction: vi.fn<typeof EssayActions.changeOutlineAction>(
    unmocked("changeOutlineAction"),
  ),
  removeEssayAction: vi.fn<typeof EssayActions.removeEssayAction>(
    unmocked("removeEssayAction"),
  ),
  saveEssayNoteAction: vi.fn<typeof EssayActions.saveEssayNoteAction>(
    unmocked("saveEssayNoteAction"),
  ),
  saveParagraphAction: vi.fn<typeof EssayActions.saveParagraphAction>(
    unmocked("saveParagraphAction"),
  ),
}));
