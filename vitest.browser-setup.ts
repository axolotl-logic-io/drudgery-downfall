// The browser tests render with the site's stylesheet,
// Tailwind utilities included, as the root layout does. Server Actions are
// mocked by the config's plugin (vitest.config.mts): a test that reaches one
// supplies its answer through vi.mocked. Each test starts from the mocks'
// defaults again.
import { beforeEach, vi } from "vitest";
import { server } from "vitest/browser";
import "#src/app/globals.css";
import {
  reduceMotion,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";

// The App Router's hooks answer as router-test-kit.ts does. The rest of Next's
// module, such as redirect, is real.
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  ...(await import("#tests/runners/vitest/shared/router-test-kit.ts")),
}));

// A test signs its user in with signInAs, or out with signOut.
vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);

// Home and grimoire panels read the same health and fight replay.
vi.mock(
  import("@/server/features/health/health-reads.ts"),
  () => import("#tests/runners/vitest/browser/shared/health-reads-test-kit.ts"),
);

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
// (tests/runners/vitest/browser/shared/sound-test-kit.ts) still hears it. This
// is a wrapper rather than a spy so that restoring mocks between tests leaves
// it in place.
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

// The window keeps its size and motion setting from one test to the next, so
// each test starts from the project's own.
beforeEach(async () => {
  keepRunnerPageStill();
  localStorage.clear();
  sessionStorage.clear();
  await reduceMotion("no-preference");
  await setViewport(server.config.browser.viewport);
});

// Grimoires and a grimoire's Members tab reach these. Tests of membership flows
// supply their own results; by default a grimoire shows no Members tab, the
// user has no pending invitations, and no emailed link is an invitation's.
vi.mock(import("@/server/features/grimoires/membership-reads.ts"), () => ({
  readInvitationLink: vi.fn(() => Promise.resolve(undefined)),
}));

// Grimoires reads these. Tests of the page supply their own answers; by default
// the user has no grimoires and no invitations, and no task matches.
vi.mock(import("@/server/features/grimoires/grimoire-index-reads.ts"), () => ({
  readGrimoireIndex: vi.fn(() =>
    Promise.resolve({ entries: [], timeZone: "UTC", pinned: [], pending: [] }),
  ),
}));
vi.mock(import("@/server/features/grimoires/grimoire-search-reads.ts"), () => ({
  searchGrimoires: vi.fn(() =>
    Promise.resolve({ grimoires: [], passages: [], pending: [] }),
  ),
}));

// Home reads all it shows of its own here. By default the user has no
// task, and page tests show every section, in a row of its own.
vi.mock(import("@/server/features/home/home-reads.ts"), async () => {
  const { EVERY_HOME_PIN } = await import("#tests/shared/home-pins-samples.ts");
  return {
    readHome: vi.fn(() =>
      Promise.resolve({
        pins: EVERY_HOME_PIN,
        streaks: [],
        oneOffs: [],
        snoozes: [],
        taskPassages: { choices: [], defaultId: undefined },
      }),
    ),
  };
});

// A grimoire's page and its header take all they show from this read. Tests of
// them supply its answer, as mockGrimoirePage does; by default no grimoire is
// found.
vi.mock(import("@/server/features/grimoires/grimoire-page-reads.ts"), () => ({
  readGrimoirePage: vi.fn(() => Promise.resolve(undefined)),
}));

// By default the user hasn't connected Zotero.
vi.mock(import("@/server/features/zotero/zotero-connection-reads.ts"), () => ({
  readZoteroSetup: vi.fn(() =>
    Promise.resolve({ kind: "not-connected" as const }),
  ),
}));
