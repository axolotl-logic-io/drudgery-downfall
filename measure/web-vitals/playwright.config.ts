import { join } from "node:path";
import { defineConfig, devices, type PlaywrightTestConfig } from "@playwright/test";
import {
  applyRunEnvironment,
  currentRunId,
  measuredOrigin,
} from "#measure/web-vitals/site/run-environment.mts";
import { EXPECT_TIMEOUT_MS, MEASUREMENT_TIMEOUT_MS } from "#measure/web-vitals/site/timeouts.mts";
import { emailFromAddressEnvironment, readEmailFromAddress } from "@/server/shared/env.ts";

const SERVER_START_TIMEOUT_MS = 180_000;
const SERVER_STOP_TIMEOUT_MS = 15_000;
const runId = currentRunId();

// Playwright loads this as CommonJS, where ROOT doesn't work.
const root = join(__dirname, "../..");

applyRunEnvironment(root, runId);

// Playwright puts the named group in the environment.
const PREVIEW_READY =
  /Local:\s+(?<drudgery_downfall_measure_origin>http:\/\/localhost:\d+)[\s\S]*Ready in/u;

function measuredWebServer(): NonNullable<PlaywrightTestConfig["webServer"]> {
  const serverEmailEnvironment = emailFromAddressEnvironment(readEmailFromAddress());
  return {
    command: "bash preview/preview.sh --temporary",
    cwd: root,
    wait: { stdout: PREVIEW_READY },
    stdout: "pipe",
    stderr: "pipe",
    reuseExistingServer: false,
    timeout: SERVER_START_TIMEOUT_MS,
    // Gives the preview time to drop its database.
    gracefulShutdown: { signal: "SIGTERM", timeout: SERVER_STOP_TIMEOUT_MS },
    env: serverEmailEnvironment,
  } as const;
}

// `npx measure-web-vitals` runs this. These measurements pass or fail nothing.
export default defineConfig({
  testDir: "./subjects",
  testMatch: "*.measure.ts",
  outputDir: join(root, `measure-output/${runId}/results`),
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  // Two pages at once would slow each other down.
  workers: 1,
  timeout: MEASUREMENT_TIMEOUT_MS,
  expect: { timeout: EXPECT_TIMEOUT_MS },
  use: {
    baseURL: measuredOrigin(),
    trace: "off",
  },
  projects: [
    { name: "phone", use: devices["Pixel 7"] },
    { name: "desktop", use: devices["Desktop Chrome"] },
  ],
  webServer: measuredWebServer(),
});
