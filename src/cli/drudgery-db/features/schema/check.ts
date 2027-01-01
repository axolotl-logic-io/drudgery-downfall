import { z } from "zod";
import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { packageProgram } from "@/cli/shared/run-tool.ts";
import { createSubprocesses } from "@/cli/shared/subprocesses.ts";

const SCHEMA_CHECK_BUDGET = { name: "schema check", timeout: 60_000 };
const CHECKED = z.object({
  status: z.literal("ok"),
  warnings: z.array(z.object({ message: z.string() })).default([]),
});

function checkedAnswer(output: string): z.infer<typeof CHECKED> | undefined {
  try {
    return CHECKED.safeParse(JSON.parse(output)).data;
  } catch {
    return undefined;
  }
}

/** Checks that the migrations make the tables in the code. */
async function checkSchema(): Promise<CommandAnswer> {
  const { stdout, stderr } = await createSubprocesses(SCHEMA_CHECK_BUDGET).run(
    packageProgram("drizzle-kit"),
    ["check", "--output", "json"],
    { cwd: ROOT, allowFailure: true },
  );
  const answer = checkedAnswer(stdout);
  if (answer === undefined) {
    throw new CommandError(`${stdout}\n${stderr}\ndrizzle-kit check failed.`);
  }
  // Drizzle Kit only warns when the tables need a migration.
  if (answer.warnings.length > 0) {
    throw new CommandError(
      `${answer.warnings.map(({ message }) => message).join("\n")}\nSchema check failed. To add the missing migration, run npx drudgery-db generate.`,
    );
  }
  return { text: "The migrations match the tables.", data: { matches: true } };
}

export { checkSchema };
