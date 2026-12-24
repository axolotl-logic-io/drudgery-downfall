// The specs share a built site and test database, and run in Chromium only.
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
} from "./scripts/test-env/suite-environment.ts";
import { testRequestHeaders } from "./scripts/test-env/test-http.mts";
import {
  emailFromAddressEnvironment,
  isContinuousIntegration,
  readEmailFromAddress,
} from "./src/server/shared/env.ts";
import { PLAYWRIGHT_TIMEOUT_MS } from "./tests/shared/test-timeouts.mts";

const CPUS_PER_WORKER = 2;
const SERVER_START_TIMEOUT_MS = 180_000;
// Playwright clears test output before starting web servers and replaces
// HTML output when writing the report. Both directories belong to this run.
const runId = playwrightRunId();
const runDirectory = `playwright-runs/${runId}`;

interface RunSettings {
  forbidOnly: boolean;
  reporter: ReporterDescription[];
}

const CI_RUN: RunSettings = {
  forbidOnly: true,
  // The list reporter prints the web servers' output in the job's log. The
  // github reporter annotates the PR, and the CI workflow uploads the HTML
  // report, with each failure's trace, when the run fails.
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

// The runner, its workers and the web server all use the Playwright suite's
// database and email outbox.
applySuiteEnvironment("playwright", runId);

const run = runSettings();

// Playwright captures both values before launching its workers. Node reads
// the extra CA file when each worker starts.
const OWN_SERVER_LISTENING =
  /DRUDGERY_DOWNFALL_PLAYWRIGHT_ORIGIN=(?<drudgery_downfall_playwright_origin>https:\/\/localhost:\d+) NODE_EXTRA_CA_CERTS=(?<node_extra_ca_certs>[^\n]+)\n/u;
const FAKE_ZOTERO_LISTENING =
  /ZOTERO_API_ORIGIN=(?<zotero_api_origin>\S+) ZOTERO_OAUTH_ORIGIN=(?<zotero_oauth_origin>\S+)/u;
function testWebServers(): NonNullable<PlaywrightTestConfig["webServer"]> {
  // Give the web server the sender that the runner expects on test emails.
  const serverEmailEnvironment = emailFromAddressEnvironment(
    readEmailFromAddress(),
  );
  const site = {
    command: "bash scripts/test-env/start-playwright-site.sh",
    wait: { stdout: OWN_SERVER_LISTENING },
    stdout: "pipe",
    stderr: "pipe",
    reuseExistingServer: false,
    timeout: SERVER_START_TIMEOUT_MS,
    env: serverEmailEnvironment,
  } as const;
  return [
    // The fake Zotero (tests/shared/zotero/fake-zotero.ts) starts first.
    // Playwright copies its origin from the line it prints into
    // ZOTERO_API_ORIGIN and ZOTERO_OAUTH_ORIGIN, which the site's server
    // below and the tests then read.
    {
      command:
        "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/shared/zotero/serve-fake-zotero.ts",
      wait: { stdout: FAKE_ZOTERO_LISTENING },
      stdout: "pipe",
      stderr: "pipe",
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
    },
    // Read the port from the server that actually bound it.
    site,
  ];
}

export default defineConfig({
  testDir: "./tests/runners/playwright",
  outputDir: `${runDirectory}/results`,
  fullyParallel: true,
  forbidOnly: run.forbidOnly,
  // No run retries a failed test, in CI or locally: a test that passes only
  // on a retry is a flake, and a flake is a failure.
  retries: 0,
  reporter: run.reporter,
  // Playwright resolves percentages against all OS CPUs. Size the pool
  // against the CPUs this process can use.
  workers: Math.max(1, Math.floor(availableParallelism() / CPUS_PER_WORKER)),
  timeout: PLAYWRIGHT_TIMEOUT_MS,
  // A web-first assertion can use the rest of the test's budget.
  expect: { timeout: PLAYWRIGHT_TIMEOUT_MS },
  use: {
    baseURL: playwrightSiteOrigin(),
    extraHTTPHeaders: testRequestHeaders(runId),
    // Every run keeps a failing test's trace, in its run's results.
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: testWebServers(),
});
