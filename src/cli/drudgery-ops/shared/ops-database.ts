import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { CommandError } from "@/cli/base/command-error.ts";
import { printNote } from "@/cli/base/output.ts";
import {
  type Environment,
  nonempty,
  settingsFolder,
} from "@/cli/drudgery-ops/shared/environments.ts";
import { updateProcessEnvironment } from "@/cli/shared/node-environment.mts";
import { closeDb } from "@/server/shared/db/client.ts";
import { withVerifiedSsl } from "@/server/shared/env.ts";
import { printFailure } from "@/server/shared/errors/print-failure.ts";

const DATABASE_SETTING = "DATABASE_URL";

interface OpsSettings {
  readonly file: string;
  readonly variables: NodeJS.Dict<string>;
  readonly connectionString: string;
}

async function readOpsSettings(environment: Environment): Promise<OpsSettings> {
  const file = join(settingsFolder(), `${environment}.env`);
  const text = await readFile(file, "utf8").catch((error: unknown) => {
    throw new CommandError(`No ${file}. Run npx drudgery-ops env pull ${environment} first.`, {
      cause: error,
    });
  });
  const variables: NodeJS.Dict<string> = parseEnv(text);
  const { DATABASE_URL_UNPOOLED, DATABASE_URL } = variables;
  const connectionString = nonempty(DATABASE_URL_UNPOOLED) ?? nonempty(DATABASE_URL);
  if (connectionString === undefined) {
    throw new CommandError(`${file} has no DATABASE_URL.`);
  }
  return { file, variables, connectionString: withVerifiedSsl(connectionString) };
}

/**
 * Points the site's own database code at an environment while the work runs.
 * A failed query is printed without its values, which can hold an address or a
 * key.
 */
async function withOpsDatabase<T>(
  environment: Environment,
  operation: string,
  work: (settings: OpsSettings) => Promise<T>,
): Promise<T> {
  const settings = await readOpsSettings(environment);
  updateProcessEnvironment({ [DATABASE_SETTING]: settings.connectionString });
  printNote(`Environment: ${environment}`);
  try {
    return await work(settings);
  } catch (error) {
    if (error instanceof CommandError) {
      throw error;
    }
    printFailure("app-error", "failed", operation, error);
    throw new CommandError("The command failed. The cause is above.", { cause: error });
  } finally {
    await closeDb();
  }
}

export type { OpsSettings };
export { withOpsDatabase };
