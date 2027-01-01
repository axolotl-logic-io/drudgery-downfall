import { CommandError } from "@/cli/base/command-error.ts";
import { runTool } from "@/cli/shared/run-tool.ts";

/** Starts the local database server, or leaves it as it is if it's running. */
function startServer(): void {
  const args = ["compose", "up", "--detach", "--wait", "--no-recreate"];
  if (runTool("docker", args, { output: "errors" }) === "failed") {
    throw new CommandError(
      "The database server didn't start. Check that Docker is installed and running.",
    );
  }
}

export { startServer };
