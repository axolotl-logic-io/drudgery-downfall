import { homedir } from "node:os";
import { join } from "node:path";
import type { Argv } from "yargs";
import type { CommonOptions, Parser } from "@/cli/base/command.ts";
import { processSetting } from "@/cli/shared/node-environment.mts";

const ENVIRONMENTS = ["production", "preview", "development"] as const;

type Environment = (typeof ENVIRONMENTS)[number];

/** Adds the argument that names a deployed environment. */
function withEnvironment(
  parser: Parser,
): Argv<CommonOptions & { readonly ENVIRONMENT: Environment }> {
  return parser.positional("ENVIRONMENT", {
    choices: ENVIRONMENTS,
    demandOption: true,
    describe: "The Vercel environment",
  });
}

// A pulled sensitive variable can come back as an empty string.
function nonempty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** The folder of pulled settings. It is outside every checkout, so that no build or test loads them. */
function settingsFolder(): string {
  return nonempty(processSetting("opsDir")) ?? join(homedir(), ".config/drudgery-downfall");
}

export type { Environment };
export { nonempty, settingsFolder, withEnvironment };
