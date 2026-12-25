// `mise run setup`: installs the dependencies and prepares this
// checkout: local settings in .env.local, the two Compose database servers,
// its development database and the test browsers. The test
// databases need no setup; each suite resets its own when it runs. Runs
// before npm ci, so it imports only Node built-ins and this folder's files.

import process from "node:process";
import { devOrigin } from "#scripts/development/dev-address.ts";
import { stopDevelopmentServer } from "#scripts/development/dev-server.ts";
import {
  configurationProblems,
  localSettings,
  prepareEnvironment,
} from "#scripts/development/environment.ts";
import {
  prerequisites,
  reportFailure,
  reportUsage,
  runCommand,
  type StepOutcome,
} from "#scripts/development/steps.ts";
import { inheritedEnvironment } from "#scripts/node-environment.ts";
import { ROOT } from "#scripts/repository-root.mts";

// The first browser install downloads Chromium.
const BROWSER_INSTALL_TIMEOUT_MS = 600_000;

function requireStep(outcome: StepOutcome, message: string): void {
  if (outcome === "failed") {
    throw new Error(message);
  }
  console.log(`OK: ${message}`);
}

async function setup(): Promise<void> {
  for (const [outcome, message] of prerequisites()) {
    requireStep(outcome, message);
  }
  prepareEnvironment(ROOT, inheritedEnvironment());
  const problems = configurationProblems(
    localSettings(ROOT, inheritedEnvironment()),
  );
  if (problems.length > 0) {
    throw new Error(problems.join("\n"));
  }
  await stopDevelopmentServer(ROOT);
  console.log("Installing dependencies (npm ci)...");
  requireStep(runCommand("npm", ["ci"]), "Dependency install: npm ci.");
  requireStep(
    runCommand("mise", ["run", "db:up"], { show: true }),
    "Database servers: the development and test servers are up; when they aren't, mise run db:up says why above.",
  );
  requireStep(
    runCommand("mise", ["run", "db:migrate"], { show: true }),
    "Development database: migrated to this checkout's migrations; when it isn't, mise run db:migrate says why above.",
  );
  console.log("Installing test browsers (mise run browsers:install)...");
  requireStep(
    runCommand("mise", ["run", "browsers:install"], {
      timeout: BROWSER_INSTALL_TIMEOUT_MS,
    }),
    "Test browsers: Playwright's Chromium is installed.",
  );
  console.log(
    `Ready. Run mise run dev, then open ${devOrigin()}.\nSign-in emails are JSON files in the configured EMAIL_OUTBOX_DIR. Or run mise run sign-in-link EMAIL to print a sign-in link at once.\nRun mise run test for every test but the Playwright tests, which build the site: mise run test:playwright.`,
  );
}

if (process.argv.length > 2) {
  reportUsage("mise run setup");
} else {
  await setup().catch(reportFailure);
}
