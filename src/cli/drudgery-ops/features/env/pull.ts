import { existsSync, realpathSync } from "node:fs";
import { chmod, mkdir, readFile, realpath, rm } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import process from "node:process";
import { parseEnv } from "node:util";
import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import { linkProject } from "@/cli/drudgery-ops/features/env/link.ts";
import type { VercelCheckout } from "@/cli/drudgery-ops/features/env/vercel-checkout.ts";
import type { Environment } from "@/cli/drudgery-ops/shared/environments.ts";
import { runTool } from "@/cli/shared/run-tool.ts";

const OWNER_ONLY_UMASK = 0o077;
const OWNER_ONLY_FOLDER = 0o700;
const OWNER_ONLY_FILE = 0o600;

/** The nearest folder that exists, without symbolic links. */
function existingFolder(folder: string): string {
  return existsSync(folder) ? realpathSync(folder) : existingFolder(dirname(folder));
}

function isInCheckout(folder: string, root: string): boolean {
  const existing = existingFolder(folder);
  return (
    `${existing}${sep}`.startsWith(`${realpathSync(root)}${sep}`) ||
    runTool("git", ["-C", existing, "rev-parse", "--is-inside-work-tree"], {
      cwd: root,
      output: "hidden",
    }) === "succeeded"
  );
}

async function pullSettings(
  { root, vercel }: VercelCheckout,
  environment: Environment,
  target: string,
): Promise<void> {
  // vercel would write through a symbolic link, and keep an old file's mode.
  await rm(target, { force: true });
  const args = ["env", "pull", target, `--environment=${environment}`, "--yes"];
  if (runTool(vercel, args, { cwd: root, output: "errors" }) === "failed") {
    throw new CommandError(`The ${environment} settings weren't pulled. The cause is above.`);
  }
  await chmod(target, OWNER_ONLY_FILE);
}

/** Pulls an environment's variables to a private file outside every checkout. */
async function pullEnvironment(
  checkout: VercelCheckout,
  environment: Environment,
  settingsFolder: string,
): Promise<CommandAnswer> {
  const wanted = resolve(settingsFolder);
  if (isInCheckout(wanted, checkout.root)) {
    throw new CommandError(
      `Refusing to pull secrets into the checkout: ${wanted}. Set DRUDGERY_DOWNFALL_OPS_DIR outside it.`,
    );
  }
  const umask = process.umask(OWNER_ONLY_UMASK);
  try {
    await mkdir(wanted, { recursive: true });
    const folder = await realpath(wanted);
    await chmod(folder, OWNER_ONLY_FOLDER);
    if (!existsSync(join(checkout.root, ".vercel/project.json"))) {
      linkProject(checkout);
    }
    const file = join(folder, `${environment}.env`);
    await pullSettings(checkout, environment, file);
    const variables = Object.keys(parseEnv(await readFile(file, "utf8")));
    return {
      text: `Pulled ${environment} to ${file}. Variables:\n${variables.join(" ")}`,
      data: { environment, file, variables },
    };
  } finally {
    process.umask(umask);
  }
}

export { pullEnvironment };
