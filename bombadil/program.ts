import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { join, relative } from "node:path";
import process from "node:process";
import { applyRunEnvironment } from "#measure/web-vitals/site/run-environment.mts";
import { CommandError } from "@/cli/base/command-error.ts";
import { CommandInputError } from "@/cli/base/command-input-error.ts";
import { parseTyped, programParser, withHelp } from "@/cli/base/command-line.ts";
import { explainFailure } from "@/cli/base/explain-failure.ts";
import { printNote } from "@/cli/base/output.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { previewDatabase } from "@/cli/drudgery-db/shared/database-names.mts";
import { inheritedEnvironment, updateProcessEnvironment } from "@/cli/shared/node-environment.mts";
import { packageProgram } from "@/cli/shared/run-tool.ts";
import { HOME_PATH } from "@/shared/constants/routes.ts";
import { stopGroup } from "./process-group.ts";
import { sampleSessionCookie } from "./sample-session.ts";
import { startTemporaryPreview } from "./temporary-preview.ts";

const PROGRAM = "run-bombadil";
const SPECIFICATION = "bombadil/specification.ts";
const FOLDER = "bombadil-runs";
const DEFAULT_TIME_LIMIT = "5m";
const TIME_LIMIT = /^\d+[smhd]$/u;
const STOP_SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
const FOUND_VIOLATIONS = 2;
const INTERRUPTED = 130;

interface Choices {
  readonly timeLimit: string;
  readonly exitOnViolation: boolean | undefined;
  readonly headed: boolean | undefined;
}

function bombadilOptions(choices: Choices): readonly string[] {
  const { timeLimit, exitOnViolation, headed } = choices;
  if (!TIME_LIMIT.test(timeLimit)) {
    throw new CommandInputError("--time-limit needs a number and a unit, such as 90s, 5m or 1h.");
  }
  return [
    `--time-limit=${timeLimit}`,
    ...(exitOnViolation === true ? ["--exit-on-violation"] : []),
    ...(headed === true ? [] : ["--headless"]),
  ];
}

/** Returns Bombadil's exit status. An interruption stops it, and then throws. */
async function testSite(
  args: readonly string[],
  interruption: AbortSignal,
): Promise<number | undefined> {
  const child = spawn(packageProgram("bombadil"), ["browser", "test", ...args], {
    cwd: ROOT,
    env: inheritedEnvironment(),
    detached: true,
    stdio: ["ignore", "inherit", "inherit"],
  });
  try {
    await once(child, "exit", { signal: interruption });
  } catch (error) {
    if (child.pid !== undefined) {
      // Bombadil finishes its trace after SIGINT, but not after SIGTERM.
      await stopGroup(child.pid, "SIGINT");
    }
    throw error;
  }
  return child.exitCode ?? undefined;
}

async function explore(choices: Choices, interruption: AbortSignal): Promise<void> {
  const runId = new Date().toISOString().replaceAll(/[:.]/gu, "-");
  const trace = join(ROOT, FOLDER, runId);
  const options = bombadilOptions(choices);
  await mkdir(join(ROOT, FOLDER), { recursive: true });

  // The site and this program need the same database and session secret.
  applyRunEnvironment(ROOT, `bombadil-${runId}`);
  await using preview = await startTemporaryPreview(interruption);
  updateProcessEnvironment({ APP_ORIGIN: preview.origin });
  const cookie = await sampleSessionCookie(previewDatabase(ROOT).url);

  const status = await testSite(
    [
      ...options,
      `--cookie=${cookie}`,
      `--output-path=${trace}`,
      new URL(HOME_PATH, preview.origin).href,
      SPECIFICATION,
    ],
    interruption,
  );
  if (status !== 0 && status !== FOUND_VIOLATIONS) {
    throw new CommandError("Bombadil failed, as shown above.");
  }
  const file = relative(process.cwd(), trace);
  printNote(
    `To look through the run: npx bombadil browser inspect ${file}\nThe command above that reproduces it can't work, because its preview has stopped.`,
  );
  if (status === FOUND_VIOLATIONS) {
    throw new CommandError("Bombadil found violations, as shown above.");
  }
}

/** Lets Bombadil use a signed-in production build of this checkout, and look for faults. */
async function runBombadil(args: readonly string[]): Promise<void> {
  await explainFailure(PROGRAM, async () => {
    const parser = programParser(PROGRAM)
      .usage(
        "$0\n\nLet Bombadil use the site at random, signed in to an account with sample data, and report what breaks",
      )
      .options({
        "time-limit": {
          type: "string",
          requiresArg: true,
          default: DEFAULT_TIME_LIMIT,
          describe: "Stop after this long, such as 90s or 1h",
        },
        "exit-on-violation": { type: "boolean", describe: "Stop at the first violation" },
        headed: { type: "boolean", describe: "Show the browser" },
      });
    const typed = await parseTyped(withHelp(parser), args);
    if (typed === undefined) {
      return;
    }
    const interruption = new AbortController();
    for (const signal of STOP_SIGNALS) {
      process.on(signal, () => interruption.abort());
    }
    try {
      await explore(typed, interruption.signal);
    } catch (error) {
      if (!interruption.signal.aborted) {
        throw error;
      }
      printNote("Stopped early.");
      process.exitCode = INTERRUPTED;
    }
  });
}

export { runBombadil };
