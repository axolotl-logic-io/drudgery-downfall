import { cp, mkdtempDisposable, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import { printNote } from "@/cli/base/output.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { packageProgram } from "@/cli/shared/run-tool.ts";
import { createSubprocesses } from "@/cli/shared/subprocesses.ts";

const NO_SCHEMA_CHANGES = /^No schema changes, nothing to migrate/mu;
const SCHEMA_CHECK_BUDGET = { name: "schema check", timeout: 60_000 };

/** Generates a migration in a scratch folder, which must come out empty. */
async function checkSchema(): Promise<CommandAnswer> {
  const subprocess = createSubprocesses(SCHEMA_CHECK_BUDGET);
  await using scratch = await mkdtempDisposable(path.join(tmpdir(), "drudgery-downfall-schema-"));
  const migrationsFolder = path.join(scratch.path, "drizzle");
  await cp(path.join(ROOT, "drizzle"), migrationsFolder, { recursive: true });
  await symlink(path.join(ROOT, "src"), path.join(scratch.path, "src"), "dir");
  // Drizzle Kit reads the @/ alias from the folder that it runs in.
  await symlink(path.join(ROOT, "tsconfig.json"), path.join(scratch.path, "tsconfig.json"));
  readMigrationFiles({ migrationsFolder });

  async function drizzleKit(task: string): Promise<string> {
    const { status, stdout, stderr } = await subprocess.run(
      packageProgram("drizzle-kit"),
      [task, "--config", path.join(ROOT, "drizzle.config.ts")],
      { cwd: scratch.path, allowFailure: true },
    );
    if (status !== 0) {
      throw new CommandError(`${stdout}\n${stderr}\ndrizzle-kit ${task} failed.`);
    }
    if (stderr !== "") {
      printNote(stderr.trimEnd());
    }
    return stdout;
  }

  await drizzleKit("check");
  const output = await drizzleKit("generate");
  if (!NO_SCHEMA_CHANGES.test(output)) {
    throw new CommandError(
      `${output}\nSchema check failed. Update the migration history with npx drudgery-db generate.`,
    );
  }
  return { text: "The migrations match the tables.", data: { matches: true } };
}

export { checkSchema };
