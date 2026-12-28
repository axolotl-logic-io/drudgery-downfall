import { cp, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { ROOT } from "#scripts/repository-root.mts";
import { SCHEMA_CHECK_BUDGET } from "#scripts/subprocess-budgets.ts";
import { createSubprocesses } from "#scripts/subprocesses.mts";

const NO_SCHEMA_CHANGES = /^No schema changes, nothing to migrate/mu;

async function checkSchema(): Promise<void> {
  const subprocess = createSubprocesses(SCHEMA_CHECK_BUDGET);
  const scratch = await mkdtemp(
    path.join(tmpdir(), "drudgery-downfall-schema-"),
  );
  try {
    const migrationsFolder = path.join(scratch, "drizzle");
    await cp(path.join(ROOT, "drizzle"), migrationsFolder, {
      recursive: true,
    });
    await symlink(path.join(ROOT, "src"), path.join(scratch, "src"), "dir");
    // Drizzle Kit reads the @/ alias from the folder that it runs in.
    await symlink(
      path.join(ROOT, "tsconfig.json"),
      path.join(scratch, "tsconfig.json"),
    );
    readMigrationFiles({ migrationsFolder });

    const config = path.join(ROOT, "drizzle.config.ts");
    await subprocess.run("drizzle-kit", ["check", "--config", config], {
      cwd: scratch,
      forwardOutput: true,
    });
    const { stdout: output, stderr } = await subprocess.run(
      "drizzle-kit",
      ["generate", "--config", config],
      { cwd: scratch },
    );
    process.stderr.write(stderr);
    if (!NO_SCHEMA_CHANGES.test(output)) {
      throw new Error(
        `${output}\nSchema check failed. Update the migration history with mise run db:generate.`,
      );
    }
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

await checkSchema();
