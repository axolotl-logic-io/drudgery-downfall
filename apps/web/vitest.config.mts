import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import {
  type PlaywrightProviderOptions,
  playwright,
} from "@vitest/browser-playwright";
import {
  configDefaults,
  defineConfig,
  type TestProjectInlineConfiguration,
} from "vitest/config";
import type { BrowserCommandContext, BrowserInstanceOption } from "vitest/node";
import { browserServerGate } from "./scripts/test-env/browser-server-gate.mts";
import { suiteEnvironment } from "./scripts/test-env/suite-environment.ts";
import { testRequestHeaders } from "./scripts/test-env/test-http.mts";
import { materialPixels } from "./test/component-integration/components/appearance-material-test-kit.mts";
import { serveAppearancePreference } from "./test/component-integration/components/appearance-preference-test-kit.mts";
import {
  REPOSITORY_TEST_BUDGET,
  SERVER_TEST_BUDGET,
} from "./test/support/test-timeouts.mts";
import { prebundledBrowserDeps } from "./vitest.browser-deps.mts";

// The site's folder. The repository root's vitest.config.mts uses this config
// too, so no path here may depend on the working directory.
const WEB_ROOT: string = import.meta.dirname;

// Keep source CSS for the repository guards and the browser integrations.
const SRC_CSS = { include: [/\/src\/.+\.css/u] };
const BROWSER_TESTS = "test/component-integration/**/*.browser.test.tsx";
// Tests against the test database, which the server project runs.
const SERVER_TESTS = "test/component-integration/**/*.server.test.ts";
// These in-process Vite guards run with the repository tests.
const VITE_INTEGRATION_TESTS = [
  "test/component-integration/vitest.browser-deps.test.mts",
];
// Browser tests that need the browser's time zone, run by a ui-integration-<zone>
// project for each of ZONES rather than in the machine's zone.
const ZONED_BROWSER_TESTS =
  "test/component-integration/**/*.zoned.browser.test.tsx";
// Browser tests that need a touch screen, such as the phone checks, run by
// the ui-integration-touch project, whose pages have touch on (hasTouch). Touch
// can't be turned on per test. isMobile stays off: Vitest renders the test
// in an iframe, so it would scale the runner's page, not the page under test.
const TOUCH_BROWSER_TESTS =
  "test/component-integration/**/*.touch.browser.test.tsx";

// The zones the zoned browser tests run in, each with a locale used there:
// two zones on either side of UTC, where the server renders times, so the
// browser's zone is told apart from the server's and from the machine's.
const ZONES = [
  { timezoneId: "America/New_York", locale: "en-US" },
  { timezoneId: "Asia/Tokyo", locale: "ja-JP" },
] as const;

// Switches the system color scheme the page under test sees
// (test/component-integration/browser-test-kit.ts declares it for the tests).
async function emulateColorScheme(
  context: BrowserCommandContext,
  colorScheme: "light" | "dark",
): Promise<void> {
  await context.page.emulateMedia({ colorScheme });
}

async function emulateForcedColors(
  context: BrowserCommandContext,
  forcedColors: "active" | "none",
): Promise<void> {
  await context.page.emulateMedia({ forcedColors });
}

async function reduceMotion(
  context: BrowserCommandContext,
  enabled = true,
): Promise<void> {
  let reducedMotion: "reduce" | "no-preference" = "reduce";
  if (!enabled) {
    reducedMotion = "no-preference";
  }
  await context.page.emulateMedia({ reducedMotion });
}

// Real touch input for a locator supplied by a browser test.
async function tap(
  context: BrowserCommandContext,
  selector: string,
): Promise<void> {
  await context.iframe.locator(selector).tap();
}

const WHEEL_UP_PIXELS = -400;

// Deliver wheel input through the browser, including its native default scroll.
async function wheelUp(context: BrowserCommandContext): Promise<void> {
  const frame = await context.page.locator("iframe[data-vitest]").boundingBox();
  if (frame === null) {
    throw new Error("The browser test iframe is not visible");
  }
  // Hovering a locator scrolls it into view. Move within the visible iframe.
  await context.page.mouse.move(
    frame.x + frame.width / 2,
    frame.y + frame.height / 2,
  );
  await context.page.mouse.wheel(0, WHEEL_UP_PIXELS);
}

// How many test files each browser runs at once, per browser project. Every
// action a test takes (a click, a hover, a key) waits on the page's frames,
// and pages that start together starve each other's: with Vitest's default
// of one file per core but one, 9 pages per browser, the theme picker's
// first tests, which start in that first batch, took up to 3.4 s, and
// failed the 15 s test timeout when the machine was about 4 times busier
// (#351's verify). With 2 the slowest browser test took 0.9-1.1 s, the
// browser projects alone took the same 24 s as with 9, since their longest
// file sets the wall time, and the whole run about 8 s longer
// (flakes-are-failures, web-tests-under-load).
const BROWSER_FILES_AT_ONCE = 2;

// Every browser project runs its tests in Chromium only.
function chromiumOnly(): BrowserInstanceOption[] {
  return [{ browser: "chromium" }];
}

// Bound concurrent server-test files on the shared local PostgreSQL server.
const SERVER_TEST_FILES_AT_ONCE = 3;

// When a run has several projects, these run one after another, after the
// repository projects, so only one project's browsers run at once. Vitest
// also needs projects with different maxWorkers to be in different groups.
const GROUP_ORDERS = {
  "ui-integration": 1,
  "ui-integration-America/New_York": 2,
  "ui-integration-Asia/Tokyo": 3,
  "ui-integration-touch": 4,
  server: 5,
  stories: 6,
} as const;

type BrowserProjectName = Exclude<
  keyof typeof GROUP_ORDERS,
  "server" | "stories"
>;

// The site's stylesheet and Next's client code, for every browser project.
// The site's Markdown is styled by Tailwind utilities generated from
// globals.css; Next builds them with @tailwindcss/turbopack. Next's client
// code, such as next/link, reads process.env, which only Node defines. Vite
// still replaces process.env.NODE_ENV. prebundledBrowserDeps fixes the
// dependencies Vite pre-bundles, so none is optimized mid-run.
const browserRun = crypto.randomUUID();
const browserHeaders = testRequestHeaders(browserRun);
const BROWSER_API = { port: 0, host: "127.0.0.1" };
const BROWSER_PROJECT = {
  // Wait for Vitest to substitute Server Action mocks before following imports.
  server: { preTransformRequests: false },
  plugins: [
    browserServerGate(browserRun),
    tailwindcss(),
    prebundledBrowserDeps(),
  ],
  define: { "process.env": "{}" },
};

function browserProvider(
  options: NonNullable<PlaywrightProviderOptions["contextOptions"]> = {},
): ReturnType<typeof playwright> {
  const contextOptions = { ...options };
  contextOptions.extraHTTPHeaders = browserHeaders;
  return playwright({ contextOptions });
}

// A browser project whose pages are opened with the given context options.
function contextBrowserProject(
  name: BrowserProjectName,
  include: string,
  contextOptions: NonNullable<PlaywrightProviderOptions["contextOptions"]>,
): TestProjectInlineConfiguration {
  return {
    ...BROWSER_PROJECT,
    test: {
      name,
      api: BROWSER_API,
      include: [include],
      setupFiles: ["./vitest.browser-setup.ts"],
      css: SRC_CSS,
      maxWorkers: BROWSER_FILES_AT_ONCE,
      sequence: { groupOrder: GROUP_ORDERS[name] },
      browser: {
        enabled: true,
        headless: true,
        provider: browserProvider(contextOptions),
        instances: chromiumOnly(),
        commands: {
          emulateColorScheme,
          emulateForcedColors,
          reduceMotion,
          wheelUp,
          tap,
          materialPixels,
          serveAppearancePreference,
        },
      },
    },
  };
}

// A browser project for the zoned browser tests in zone.
function zonedBrowserProject({
  timezoneId,
  locale,
}: (typeof ZONES)[number]): TestProjectInlineConfiguration {
  return contextBrowserProject(
    `ui-integration-${timezoneId}`,
    ZONED_BROWSER_TESTS,
    {
      timezoneId,
      locale,
    },
  );
}

const uiIntegrationProjects: TestProjectInlineConfiguration[] = [
  {
    ...BROWSER_PROJECT,
    test: {
      name: "ui-integration",
      api: BROWSER_API,
      include: [BROWSER_TESTS],
      // The ui-integration-<zone> and ui-integration-touch projects run these.
      exclude: [
        ...configDefaults.exclude,
        ZONED_BROWSER_TESTS,
        TOUCH_BROWSER_TESTS,
      ],
      setupFiles: ["./vitest.browser-setup.ts"],
      css: SRC_CSS,
      maxWorkers: BROWSER_FILES_AT_ONCE,
      sequence: { groupOrder: GROUP_ORDERS["ui-integration"] },
      browser: {
        enabled: true,
        headless: true,
        provider: browserProvider(),
        instances: chromiumOnly(),
        commands: {
          emulateColorScheme,
          emulateForcedColors,
          reduceMotion,
          wheelUp,
          tap,
          materialPixels,
          serveAppearancePreference,
        },
      },
    },
  },
  ...ZONES.map(zonedBrowserProject),
  contextBrowserProject("ui-integration-touch", TOUCH_BROWSER_TESTS, {
    hasTouch: true,
  }),
];

const serverEnvironment = suiteEnvironment("server");
serverEnvironment.EMAIL_OUTBOX_DIR = `${WEB_ROOT}/${serverEnvironment.EMAIL_OUTBOX_DIR}`;

// The server tests, in Node against the server test database, with real
// users and sessions from the kit in test/*/test-database/. Vitest runs a
// project's global setup only when the run includes that project's tests, so
// no other suite resets the database.
const serverProject: TestProjectInlineConfiguration = {
  test: {
    name: "server",
    environment: "node",
    include: [SERVER_TESTS],
    env: serverEnvironment,
    setupFiles: ["./vitest.server-setup.ts"],
    // Reset the database and start one fake Zotero for the run.
    globalSetup: [
      "./vitest.server-reset.ts",
      "./test/support/zotero/fake-zotero-global-setup.ts",
    ],
    maxWorkers: SERVER_TEST_FILES_AT_ONCE,
    sequence: { groupOrder: GROUP_ORDERS.server },
    testTimeout: SERVER_TEST_BUDGET.timeout,
    hookTimeout: SERVER_TEST_BUDGET.timeout,
  },
};

// Renders every story in Chromium as a test. A story fails when it throws,
// when its play function fails, or when axe-core finds an accessibility
// violation in it, since .storybook/preview.tsx sets the a11y addon's test
// to "error". The stories run in the default theme; the theme-tokens UI
// integration test checks each theme's contrast. Storybook supplies its own
// Vite plugins, so this project doesn't inherit the root options.
const storiesProject: TestProjectInlineConfiguration = {
  extends: false,
  root: WEB_ROOT,
  plugins: [storybookTest({ configDir: `${WEB_ROOT}/.storybook` })],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    name: "stories",
    sequence: { groupOrder: GROUP_ORDERS.stories },
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: chromiumOnly(),
    },
  },
};

// Each test task in mise.toml selects its projects by name. Projects inherit
// these root options unless they set `extends: false`; arrays such as
// setupFiles would be concatenated, so each project sets its own.
export default defineConfig({
  root: WEB_ROOT,
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    // Before each test, every mock goes back to the implementation it was made
    // with, and every vi.spyOn spy is taken off its object, so no test's
    // result depends on the tests that ran before it (#1206). A test, or its
    // beforeEach, sets up every answer it relies on: one set up at a file's
    // top or in beforeAll is gone by the first test.
    mockReset: true,
    restoreMocks: true,
    tags: [
      { name: "discoverability" },
      { name: "keyboard-focus" },
      { name: "feedback-recovery" },
      { name: "navigation-context" },
      { name: "visual-pointer" },
    ],
    projects: [
      {
        test: {
          name: "repository",
          testTimeout: REPOSITORY_TEST_BUDGET.timeout,
          environment: "node",
          include: [
            "test/{component,component-integration}/**/*.test.{ts,mts}",
          ],
          css: SRC_CSS,
          exclude: [
            ...configDefaults.exclude,
            SERVER_TESTS,
            ...VITE_INTEGRATION_TESTS,
          ],
        },
      },
      {
        test: {
          name: "vite-integration",
          testTimeout: REPOSITORY_TEST_BUDGET.timeout,
          environment: "node",
          include: VITE_INTEGRATION_TESTS,
        },
      },
      ...uiIntegrationProjects,
      serverProject,
      storiesProject,
    ],
  },
});
