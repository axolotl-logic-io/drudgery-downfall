import { availableParallelism } from "node:os";
import {
  defineConfig,
  devices,
  type PlaywrightTestConfig,
  type ReporterDescription,
} from "@playwright/test";
import {
  applySuiteEnvironment,
  playwrightRunId,
  playwrightSiteOrigin,
} from "#scripts/test-env/suite-environment.mts";
import { testRequestHeaders } from "#scripts/test-env/test-http.mts";
import {
  PLAYWRIGHT_ASSERTION_TIMEOUT_MS,
  PLAYWRIGHT_TIMEOUT_MS,
} from "#tests/shared/test-timeouts.mts";
import {
  emailFromAddressEnvironment,
  isContinuousIntegration,
  readEmailFromAddress,
} from "@/server/shared/env.ts";

const CPUS_PER_WORKER = 2;
const SERVER_START_TIMEOUT_MS = 180_000;
const SERVER_STOP_TIMEOUT_MS = 15_000;
const runId = playwrightRunId();
const runDirectory = `playwright-runs/${runId}`;

interface RunSettings {
  forbidOnly: boolean;
  reporter: ReporterDescription[];
}

const CI_RUN: RunSettings = {
  forbidOnly: true,
  reporter: [
    ["list"],
    ["github"],
    ["html", { open: "never", outputFolder: `${runDirectory}/report` }],
    ["json", { outputFile: `${runDirectory}/timings.json` }],
  ],
};

const LOCAL_RUN: RunSettings = {
  forbidOnly: false,
  reporter: [["list"]],
};

function runSettings(): RunSettings {
  if (isContinuousIntegration()) {
    return CI_RUN;
  }
  return LOCAL_RUN;
}

applySuiteEnvironment("playwright", __dirname, runId);

const run = runSettings();

const OWN_SERVER_LISTENING =
  /DRUDGERY_DOWNFALL_PLAYWRIGHT_ORIGIN=(?<drudgery_downfall_playwright_origin>https:\/\/localhost:\d+) NODE_EXTRA_CA_CERTS=(?<node_extra_ca_certs>[^\n]+)\n/u;
const FAKE_ZOTERO_LISTENING =
  /ZOTERO_API_ORIGIN=(?<zotero_api_origin>\S+) ZOTERO_OAUTH_ORIGIN=(?<zotero_oauth_origin>\S+)/u;
function testWebServers(): NonNullable<PlaywrightTestConfig["webServer"]> {
  const serverEmailEnvironment = emailFromAddressEnvironment(readEmailFromAddress());
  const site = {
    command: "bash scripts/test-env/start-playwright-site.sh",
    wait: { stdout: OWN_SERVER_LISTENING },
    stdout: "pipe",
    stderr: "pipe",
    reuseExistingServer: false,
    timeout: SERVER_START_TIMEOUT_MS,
    // Gives the site's script time to drop its database.
    gracefulShutdown: { signal: "SIGTERM", timeout: SERVER_STOP_TIMEOUT_MS },
    env: serverEmailEnvironment,
  } as const;
  return [
    {
      command:
        "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/shared/zotero/serve-fake-zotero.ts",
      wait: { stdout: FAKE_ZOTERO_LISTENING },
      stdout: "pipe",
      stderr: "pipe",
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
    },
    site,
  ];
}

export default defineConfig({
  testDir: "./tests/runners/playwright",
  outputDir: `${runDirectory}/results`,
  fullyParallel: true,
  forbidOnly: run.forbidOnly,
  retries: 0,
  reporter: run.reporter,
  workers: Math.max(1, Math.floor(availableParallelism() / CPUS_PER_WORKER)),
  timeout: PLAYWRIGHT_TIMEOUT_MS,
  expect: { timeout: PLAYWRIGHT_ASSERTION_TIMEOUT_MS },
  use: {
    baseURL: playwrightSiteOrigin(),
    extraHTTPHeaders: testRequestHeaders(runId),
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: testWebServers(),
});
