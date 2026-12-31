import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import type { VercelCheckout } from "@/cli/drudgery-ops/features/env/vercel-checkout.ts";
import { runTool } from "@/cli/shared/run-tool.ts";

const VERCEL_SCOPE = "modest-progress";
const VERCEL_PROJECT = "drudgery-downfall";

function linkProject({ root, vercel }: VercelCheckout): void {
  const args = ["link", "--yes", "--project", VERCEL_PROJECT, "--scope", VERCEL_SCOPE];
  if (runTool(vercel, args, { cwd: root, output: "interactive", timeout: 0 }) === "failed") {
    throw new CommandError("The checkout wasn't linked. The output of vercel is above.");
  }
}

function link(checkout: VercelCheckout): Promise<CommandAnswer> {
  linkProject(checkout);
  return Promise.resolve({
    text: `This checkout is linked to ${VERCEL_SCOPE}/${VERCEL_PROJECT}.`,
    data: { scope: VERCEL_SCOPE, project: VERCEL_PROJECT },
  });
}

export { link, linkProject };
