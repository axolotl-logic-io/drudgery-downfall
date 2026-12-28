import type { CommandAnswer } from "@/cli/drudgery/base/command.ts";
import { errorText, readError } from "@/cli/shared/read-error.ts";

async function errorDetails(groupId: string): Promise<CommandAnswer> {
  const report = await readError(groupId);
  return { text: errorText(report), data: report };
}

export { errorDetails };
