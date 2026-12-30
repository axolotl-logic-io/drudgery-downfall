import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { parseEnv } from "node:util";
import { processSetting, updateProcessEnvironment } from "#scripts/node-environment.mts";
import { closeDb } from "@/server/shared/db/client.ts";
import { withVerifiedSsl } from "@/server/shared/env.ts";
import { printFailure } from "@/server/shared/errors/print-failure.ts";

const ENVIRONMENTS: ReadonlySet<string> = new Set(["production", "preview", "development"]);

const DATABASE_SETTING = "DATABASE_URL";

function isOpsEnvironment(name: string | undefined): name is string {
  return name !== undefined && ENVIRONMENTS.has(name);
}

// A pulled sensitive variable can come back as an empty string.
function nonempty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed === "" ? undefined : trimmed;
}

interface OpsSettings {
  readonly file: string;
  readonly variables: NodeJS.Dict<string>;
  readonly connectionString: string;
}

// When something is missing, this says so and sets the exit code.
async function readOpsSettings(environment: string): Promise<OpsSettings | undefined> {
  const dir = nonempty(processSetting("opsDir")) ?? join(homedir(), ".config/drudgery-downfall");
  const file = join(dir, `${environment}.env`);
  let variables: NodeJS.Dict<string>;
  try {
    variables = parseEnv(await readFile(file, "utf8"));
  } catch {
    console.error(`No ${file}. Run \`mise run ops:env ${environment}\` first.`);
    process.exitCode = 1;
    return undefined;
  }
  const { DATABASE_URL_UNPOOLED, DATABASE_URL } = variables;
  const connectionString = nonempty(DATABASE_URL_UNPOOLED) ?? nonempty(DATABASE_URL);
  if (connectionString === undefined) {
    console.error(`${file} has no DATABASE_URL.`);
    process.exitCode = 1;
    return undefined;
  }
  return {
    file,
    variables,
    connectionString: withVerifiedSsl(connectionString),
  };
}

// Points the site's own database code at the environment while the work runs.
// A failed query is printed without its values, which can hold an address or a
// key.
async function withOpsDatabase(
  environment: string,
  operation: string,
  work: (settings: OpsSettings) => Promise<void>,
): Promise<void> {
  const settings = await readOpsSettings(environment);
  if (settings === undefined) {
    return;
  }
  updateProcessEnvironment({ [DATABASE_SETTING]: settings.connectionString });
  console.log(`Environment: ${environment}`);
  try {
    await work(settings);
  } catch (error) {
    printFailure("app-error", "failed", operation, error);
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}

export type { OpsSettings };
export { isOpsEnvironment, nonempty, withOpsDatabase };
