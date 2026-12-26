import { z } from "zod";
import { CLI_PROBLEMS } from "#src/shared/constants/cli.ts";

const CLI_ACCOUNT = z.object({
  name: z.string().nullable(),
  email: z.string(),
  isAdmin: z.boolean(),
  permissions: z.string().array().readonly(),
});
type CliAccount = Readonly<z.infer<typeof CLI_ACCOUNT>>;

const CLI_PROBLEM = z.enum(CLI_PROBLEMS);
type CliProblem = z.infer<typeof CLI_PROBLEM>;

const CLI_PROBLEM_ANSWER = z.object({ problem: CLI_PROBLEM });

export type { CliAccount, CliProblem };
export { CLI_ACCOUNT, CLI_PROBLEM_ANSWER };
