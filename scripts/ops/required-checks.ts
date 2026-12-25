// Compare main's branch protection with the jobs of every workflow that runs
// on pull requests.
import { glob, readFile } from "node:fs/promises";
import process from "node:process";
import { parse } from "yaml";
import { z } from "zod";
import { BRANCH_PROTECTION_BUDGET } from "#scripts/subprocess-budgets.ts";
import { createSubprocesses } from "#scripts/subprocesses.mts";

// The GitHub Actions app, which reports every workflow job's check.
const GITHUB_ACTIONS = 15_368;
const WORKFLOW_FILES = ".github/workflows/*.{yml,yaml}";
const MAIN = "main";
const REPOSITORY = "repos/{owner}/{repo}";

const LINES = /\r?\n/u;
// The parts of a workflow file that name its checks.
const WORKFLOW = z.object({
  on: z.record(z.string(), z.unknown()),
  jobs: z.record(z.string(), z.object({ name: z.string().optional() })),
});
// A branch protection response as lines: "STRICT ENFORCE_ADMINS", then
// "APP_ID CONTEXT" for each required check.
const PROTECTION_LINES = [
  '"\\(.required_status_checks.strict // false) \\(.enforce_admins.enabled // false)"',
  '((.required_status_checks.checks // [])[] | "\\(.app_id // 0) \\(.context)")',
].join(", ");

interface RequiredCheck {
  readonly context: string;
  readonly appId: number;
}

interface BranchProtection {
  readonly strict: boolean;
  readonly checks: readonly RequiredCheck[];
  readonly enforceAdmins: boolean;
}

// The check names that a workflow reports on a pull request. A matrix job can
// report dynamic check names. Its stable dependent check is what branch
// protection requires.
function checkNames(text: string): string[] {
  const { on, jobs } = WORKFLOW.parse(parse(text));
  if (!("pull_request" in on)) {
    return [];
  }
  return Object.entries(jobs)
    .map(([id, { name = id }]) => name)
    .filter((name) => !name.includes("${{"));
}

function listed(names: readonly string[]): string {
  return names.map((name) => `\`${name}\``).join(", ");
}

// The command that sets main's required checks to the expected ones,
// keeping its `strict` setting, on one line for bash or zsh.
function patchCommand(isStrict: boolean, names: readonly string[]): string {
  // The API's snake_case names, written out as JSON.
  const checks = names.map(
    (context) =>
      `{"context":${JSON.stringify(context)},"app_id":${GITHUB_ACTIONS}}`,
  );
  const body = `{"strict":${JSON.stringify(isStrict)},"checks":[${checks.join(",")}]}`;
  return `  gh api --method PATCH ${REPOSITORY}/branches/${MAIN}/protection/required_status_checks --input - <<< '${body}'`;
}

// The differences between the workflows and branch protection, each with
// what to change; empty when they agree.
function requiredCheckProblems(
  workflows: readonly string[],
  rules: BranchProtection,
): string[] {
  const problems: string[] = [];
  const expected = workflows.flatMap(checkNames);
  const fromActions = new Set(
    rules.checks
      .filter(({ appId }) => appId === GITHUB_ACTIONS)
      .map(({ context }) => context),
  );
  const missing = expected.filter((name) => !fromActions.has(name));
  const unknown = rules.checks.filter(
    ({ context, appId }) =>
      appId !== GITHUB_ACTIONS || !expected.includes(context),
  );
  if (missing.length > 0 || unknown.length > 0) {
    const parts = [`\`${MAIN}\` branch protection:`];
    if (missing.length > 0) {
      parts.push(`  doesn't require ${listed(missing)} from GitHub Actions.`);
    }
    for (const { context, appId } of unknown) {
      parts.push(
        `  requires \`${context}\` (app ${appId}), which no pull request workflow job reports.`,
      );
    }
    parts.push(
      "  To require exactly the workflow jobs, run:",
      patchCommand(rules.strict, expected),
    );
    problems.push(parts.join("\n"));
  }
  if (!rules.enforceAdmins) {
    problems.push(
      `Admins can bypass \`main\`'s branch protection. To stop them, run:\n  gh api --method POST ${REPOSITORY}/branches/main/protection/enforce_admins`,
    );
  }
  return problems;
}

// Main's branch protection, read through gh. gh reports a branch without
// protection, or a failed request, on stderr, and the script stops.
async function mainProtection(): Promise<BranchProtection | undefined> {
  const subprocess = createSubprocesses(BRANCH_PROTECTION_BUDGET);
  const { status, stdout, stderr } = await subprocess.run(
    "gh",
    [
      "api",
      `${REPOSITORY}/branches/${MAIN}/protection`,
      "--jq",
      PROTECTION_LINES,
    ],
    { allowFailure: true },
  );
  if (stderr !== "") {
    process.stderr.write(stderr);
  }
  if (status !== 0) {
    process.stderr.write(`Couldn't read \`${MAIN}\`'s branch protection.\n`);
    return undefined;
  }
  const [settings = "", ...checks] = stdout.split(LINES).filter(Boolean);
  const [strict, enforceAdmins] = settings.split(" ");
  return {
    strict: strict === "true",
    enforceAdmins: enforceAdmins === "true",
    checks: checks.map((line) => {
      const [appId = "", ...context] = line.split(" ");
      return { appId: Number(appId), context: context.join(" ") };
    }),
  };
}

async function main(): Promise<void> {
  const workflows = await Array.fromAsync(glob(WORKFLOW_FILES), (file) =>
    readFile(file, "utf8"),
  );
  const protection = await mainProtection();
  if (protection === undefined) {
    process.exitCode = 1;
    return;
  }
  const problems = requiredCheckProblems(workflows, protection);
  if (problems.length === 0) {
    process.stdout.write(
      "Branch protection matches the required jobs on main.\n",
    );
    return;
  }
  process.stdout.write(`${problems.join("\n\n")}\n`);
  process.exitCode = 1;
}

if (import.meta.main) {
  await main();
}

export type { BranchProtection };
export { requiredCheckProblems };
