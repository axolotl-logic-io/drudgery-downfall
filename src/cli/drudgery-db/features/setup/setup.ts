import process from "node:process";
import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import { printNote } from "@/cli/base/output.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { migrateDevelopmentDatabase } from "@/cli/drudgery-db/features/databases/migrate.ts";
import { startServers } from "@/cli/drudgery-db/features/databases/servers.ts";
import {
  configurationProblems,
  localSettings,
  prepareEnvironment,
} from "@/cli/drudgery-db/features/setup/environment.ts";
import { inheritedEnvironment } from "@/cli/shared/node-environment.mts";
import { packageProgram, runTool } from "@/cli/shared/run-tool.ts";

const BROWSER_INSTALL_TIMEOUT_MS = 600_000;

function checkPrerequisites(): void {
  if (!process.versions.node.startsWith("24.")) {
    throw new CommandError(
      `This is Node.js ${process.versions.node}, but the site needs Node.js 24. Install it, then run npm install again.`,
    );
  }
  if (runTool("docker", ["info"], { output: "hidden" }) === "failed") {
    throw new CommandError("Docker isn't running. Install Docker and start its engine.");
  }
  if (runTool("docker", ["compose", "version"], { output: "hidden" }) === "failed") {
    throw new CommandError("Docker has no Compose. Install the Compose plugin.");
  }
}

function prepareSettings(): void {
  prepareEnvironment(ROOT, inheritedEnvironment());
  const problems = configurationProblems(localSettings(ROOT, inheritedEnvironment()));
  if (problems.length > 0) {
    throw new CommandError(problems.join("\n"));
  }
}

function installBrowsers(): void {
  const outcome = runTool(packageProgram("playwright"), ["install", "chromium"], {
    timeout: BROWSER_INSTALL_TIMEOUT_MS,
  });
  if (outcome === "failed") {
    throw new CommandError("Playwright's Chromium wasn't installed. Its output is above.");
  }
}

/** Prepares a checkout whose packages are installed. It is safe to run again. */
async function setUp(): Promise<CommandAnswer> {
  checkPrerequisites();
  prepareSettings();
  printNote("Starting the database servers...");
  startServers();
  const { text } = await migrateDevelopmentDatabase();
  printNote(text);
  printNote("Installing the test browser...");
  installBrowsers();
  return {
    text: [
      "Ready. To start the site, run npm run dev.",
      "To sign in, run npx drudgery-db sign-in-link while the site runs, and open the link.",
      "To run every test except the Playwright tests, run npm test.",
    ].join("\n"),
    data: { ready: true },
  };
}

export { setUp };
