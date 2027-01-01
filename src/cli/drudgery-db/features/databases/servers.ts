import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import { runTool } from "@/cli/shared/run-tool.ts";

const COMPOSE_FILES = ["compose.dev-db.yml", "compose.test-db.yml"] as const;

function startServers(): void {
  for (const file of COMPOSE_FILES) {
    if (runTool("docker", ["compose", "--file", file, "up", "--detach", "--wait"]) === "failed") {
      throw new CommandError(
        `The server in ${file} didn't start. Check that Docker is running and that no other program holds the server's port, then run npx drudgery-db up again. Don't start a PostgreSQL server of your own in its place: the tests need the pinned image.`,
      );
    }
  }
}

function up(): Promise<CommandAnswer> {
  startServers();
  return Promise.resolve({
    text: "The development and test database servers are up.",
    data: { servers: "up" },
  });
}

function down(): Promise<CommandAnswer> {
  for (const file of COMPOSE_FILES) {
    if (runTool("docker", ["compose", "--file", file, "down"]) === "failed") {
      throw new CommandError(
        `The server in ${file} didn't stop. Check that Docker is running, then run npx drudgery-db down again.`,
      );
    }
  }
  return Promise.resolve({
    text: "The database servers are down. The test server's databases are gone.",
    data: { servers: "down" },
  });
}

export { down, startServers, up };
