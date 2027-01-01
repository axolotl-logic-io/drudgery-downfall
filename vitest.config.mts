import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import { type PlaywrightProviderOptions, playwright } from "@vitest/browser-playwright";
import { configDefaults, defineConfig, type TestProjectInlineConfiguration } from "vitest/config";
import type { BrowserCommandContext, BrowserInstanceOption } from "vitest/node";
import { browserServerGate } from "#scripts/test-env/browser-server-gate.mts";
import { suiteEnvironment } from "#scripts/test-env/suite-environment.mts";
import { testRequestHeaders } from "#scripts/test-env/test-http.mts";
import {
  NODE_TEST_BUDGET,
  SERVER_TEST_BUDGET,
  SHELL_TEST_BUDGET,
} from "#tests/shared/test-timeouts.mts";
import { compiledReactPlugin } from "./.storybook/compiled-react-plugin.mts";
import { NEXT_INTL_SERVER } from "./.storybook/next-intl-server-alias.mts";
import { mockServerActionsPlugin } from "./.storybook/server-actions-plugin.mts";
import { ROOT } from "./src/cli/base/repository-root.mts";
import { prebundledBrowserDeps } from "./vitest.browser-deps.mts";

const PHONE_WIDTH_SETUP = "./vitest.phone-width-setup.ts";

const SRC_CSS = { include: [/\/src\/.+\.css/u] };
const NODE_TESTS = "tests/runners/vitest/node/**/*.test.{ts,mts}";
const SHELL_TESTS = "tests/runners/shell/shell.test.ts";
const SERVER_TESTS = "tests/runners/vitest/server/**/*.test.ts";
const BROWSER_TESTS = "tests/runners/vitest/browser/**/*.test.tsx";
const ZONED_BROWSER_TESTS = "tests/runners/vitest/browser/**/*.zoned.test.tsx";
const TOUCH_BROWSER_TESTS = "tests/runners/vitest/browser/**/*.touch.test.tsx";

const ZONES = [
  { timezoneId: "America/New_York", locale: "en-US" },
  { timezoneId: "Asia/Tokyo", locale: "ja-JP" },
] as const;

async function reduceMotion(
  context: BrowserCommandContext,
  reducedMotion: "reduce" | "no-preference",
): Promise<void> {
  await context.page.emulateMedia({ reducedMotion });
}

async function tap(context: BrowserCommandContext, selector: string): Promise<void> {
  await context.iframe.locator(selector).tap();
}

const WHEEL_UP_PIXELS = -400;

async function wheelUp(context: BrowserCommandContext): Promise<void> {
  const frame = await context.page.locator("iframe[data-vitest]").boundingBox();
  if (frame === null) {
    throw new Error("The browser test iframe is not visible");
  }
  await context.page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
  await context.page.mouse.wheel(0, WHEEL_UP_PIXELS);
}

const BROWSER_FILES_AT_ONCE = 2;

function chromiumOnly(): BrowserInstanceOption[] {
  return [{ browser: "chromium" }];
}

const SERVER_TEST_FILES_AT_ONCE = 3;

// Vitest needs projects with different maxWorkers in different groups.
const GROUP_ORDERS = {
  browser: 1,
  "browser-America/New_York": 2,
  "browser-Asia/Tokyo": 3,
  "browser-touch": 4,
  server: 5,
  storybook: 6,
} as const;

type BrowserProjectName = Exclude<keyof typeof GROUP_ORDERS, "server" | "storybook">;

const browserRun = crypto.randomUUID();
const browserHeaders = testRequestHeaders(browserRun);
const BROWSER_API = { port: 0, host: "127.0.0.1" };
// Next's client code reads process.env, which a browser lacks.
const BROWSER_PROJECT = {
  server: { preTransformRequests: false },
  plugins: [
    browserServerGate(browserRun),
    tailwindcss(),
    prebundledBrowserDeps(),
    mockServerActionsPlugin({
      mockImport: 'import { vi } from "vitest";',
      mock: "vi.fn",
      caller: "test",
    }),
  ],
  define: { "process.env": "{}" },
};

function browserProvider(
  options: NonNullable<PlaywrightProviderOptions["contextOptions"]>,
): ReturnType<typeof playwright> {
  return playwright({
    contextOptions: { ...options, extraHTTPHeaders: browserHeaders },
  });
}

function contextBrowserProject(
  name: BrowserProjectName,
  include: string,
  contextOptions: NonNullable<PlaywrightProviderOptions["contextOptions"]>,
  exclude: readonly string[] = [],
): TestProjectInlineConfiguration {
  return {
    ...BROWSER_PROJECT,
    test: {
      name,
      api: BROWSER_API,
      include: [include],
      exclude: [...configDefaults.exclude, ...exclude],
      setupFiles: ["./vitest.browser-setup.ts", PHONE_WIDTH_SETUP],
      css: SRC_CSS,
      maxWorkers: BROWSER_FILES_AT_ONCE,
      sequence: { groupOrder: GROUP_ORDERS[name] },
      browser: {
        enabled: true,
        headless: true,
        provider: browserProvider(contextOptions),
        instances: chromiumOnly(),
        commands: {
          reduceMotion,
          wheelUp,
          tap,
        },
      },
    },
  };
}

function zonedBrowserProject({
  timezoneId,
  locale,
}: (typeof ZONES)[number]): TestProjectInlineConfiguration {
  return contextBrowserProject(`browser-${timezoneId}`, ZONED_BROWSER_TESTS, {
    timezoneId,
    locale,
  });
}

const browserProjects: TestProjectInlineConfiguration[] = [
  contextBrowserProject("browser", BROWSER_TESTS, {}, [ZONED_BROWSER_TESTS, TOUCH_BROWSER_TESTS]),
  ...ZONES.map(zonedBrowserProject),
  contextBrowserProject("browser-touch", TOUCH_BROWSER_TESTS, {
    hasTouch: true,
  }),
];

const serverEnvironment = suiteEnvironment("server", ROOT);
serverEnvironment.EMAIL_OUTBOX_DIR = `${ROOT}/${serverEnvironment.EMAIL_OUTBOX_DIR}`;

const serverProject: TestProjectInlineConfiguration = {
  test: {
    name: "server",
    environment: "node",
    include: [SERVER_TESTS],
    env: serverEnvironment,
    setupFiles: ["./vitest.server-setup.ts"],
    globalSetup: ["./vitest.server-reset.ts", "./tests/shared/zotero/fake-zotero-global-setup.ts"],
    maxWorkers: SERVER_TEST_FILES_AT_ONCE,
    sequence: { groupOrder: GROUP_ORDERS.server },
    testTimeout: SERVER_TEST_BUDGET.timeout,
    hookTimeout: SERVER_TEST_BUDGET.timeout,
  },
};

const storybookProject: TestProjectInlineConfiguration = {
  extends: false,
  root: ROOT,
  plugins: [storybookTest({ configDir: `${ROOT}/.storybook` })],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    name: "storybook",
    setupFiles: [PHONE_WIDTH_SETUP],
    sequence: { groupOrder: GROUP_ORDERS.storybook },
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: chromiumOnly(),
    },
  },
};

export default defineConfig({
  root: ROOT,
  plugins: [compiledReactPlugin()],
  resolve: {
    alias: [NEXT_INTL_SERVER],
    tsconfigPaths: true,
  },
  test: {
    mockReset: true,
    restoreMocks: true,
    expect: { requireAssertions: true },
    projects: [
      {
        test: {
          name: "node",
          testTimeout: NODE_TEST_BUDGET.timeout,
          environment: "node",
          include: [NODE_TESTS],
          css: SRC_CSS,
        },
      },
      {
        test: {
          name: "shell",
          testTimeout: SHELL_TEST_BUDGET.timeout,
          environment: "node",
          include: [SHELL_TESTS],
        },
      },
      ...browserProjects,
      serverProject,
      storybookProject,
    ],
  },
});
