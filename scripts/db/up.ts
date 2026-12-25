// `mise run db:up`: starts the development and test database
// servers from their Compose files and waits until both are healthy. Compose
// says why one won't start.
import process from "node:process";
import {
  reportFailure,
  reportUsage,
  runCommand,
} from "#scripts/development/steps.ts";

function startServer(composeFile: string): void {
  const outcome = runCommand(
    "docker",
    ["compose", "--file", composeFile, "up", "--detach", "--wait"],
    { show: true },
  );
  if (outcome === "failed") {
    throw new Error(
      `The server in ${composeFile} didn't start. Check that Docker is running and that no other program holds the server's port, then run mise run db:up again. Don't start a PostgreSQL server of your own in its place: the tests need the pinned image.`,
    );
  }
}

if (process.argv.length > 2) {
  reportUsage("mise run db:up");
} else {
  try {
    startServer("compose.dev-db.yml");
    startServer("compose.test-db.yml");
  } catch (error) {
    reportFailure(error);
  }
}
