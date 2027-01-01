import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import { packageProgram, runTool } from "@/cli/shared/run-tool.ts";

interface MigrationChoices {
  readonly name: string | undefined;
  readonly custom: boolean | undefined;
}

/** Writes a migration. Drizzle Kit asks when a table or column may be renamed. */
function generateMigration({ name, custom }: MigrationChoices): Promise<CommandAnswer> {
  const args = ["generate"];
  if (name !== undefined) {
    args.push("--name", name);
  }
  if (custom === true) {
    args.push("--custom");
  }
  if (
    runTool(packageProgram("drizzle-kit"), args, { output: "interactive", timeout: 0 }) === "failed"
  ) {
    throw new CommandError("The migration wasn't generated. The output of drizzle-kit is above.");
  }
  return Promise.resolve({
    text: "The migrations in drizzle/ are up to date.",
    data: { folder: "drizzle" },
  });
}

export { generateMigration };
