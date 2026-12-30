import { beforeEach, vi } from "vitest";
import { server } from "vitest/browser";
import "@/app/globals.css";
import {
  reduceMotion,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  ...(await import("#tests/runners/vitest/shared/router-test-kit.ts")),
}));

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);

vi.mock(
  import("@/server/features/health/health-reads.ts"),
  () => import("#tests/runners/vitest/browser/shared/health-reads-test-kit.ts"),
);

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

// A wrapper, not a spy, so that restoring mocks leaves it in place.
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

beforeEach(async () => {
  keepRunnerPageStill();
  localStorage.clear();
  sessionStorage.clear();
  await reduceMotion("no-preference");
  await setViewport(server.config.browser.viewport);
});

vi.mock(import("@/server/features/grimoires/membership-reads.ts"), () => ({
  readInvitationLink: vi.fn(() => Promise.resolve(undefined)),
}));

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

vi.mock(import("@/server/features/home/home-reads.ts"), async () => {
  const { EVERY_HOME_PIN } = await import("#tests/shared/home-pins-samples.ts");
  return {
    readHome: vi.fn(() =>
      Promise.resolve({
        pins: EVERY_HOME_PIN,
        streaks: [],
        taskYears: [],
        oneOffs: [],
        snoozes: [],
        usualPlaces: [],
        taskPassages: { choices: [], defaultId: undefined },
        moveGrimoires: [],
      }),
    ),
  };
});

vi.mock(import("@/server/features/grimoires/grimoire-page-reads.ts"), () => ({
  readGrimoirePage: vi.fn(() => Promise.resolve(undefined)),
}));

vi.mock(import("@/server/features/zotero/zotero-connection-reads.ts"), () => ({
  readZoteroSetup: vi.fn(() =>
    Promise.resolve({ kind: "not-connected" as const }),
  ),
}));
