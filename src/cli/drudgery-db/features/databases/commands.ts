import { type Command, command, noOptions, type Parser } from "@/cli/base/command.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { cleanUp } from "@/cli/drudgery-db/features/databases/cleanup.ts";
import { migrateDevelopmentDatabase } from "@/cli/drudgery-db/features/databases/migrate.ts";
import { resetRole } from "@/cli/drudgery-db/features/databases/reset.ts";
import { down, up } from "@/cli/drudgery-db/features/databases/servers.ts";
import { DATABASE_ROLES, developmentDatabase } from "@/cli/drudgery-db/shared/database-names.mts";

const DATABASE_COMMANDS: readonly Command[] = [
  command({
    command: "up",
    describe: "Start the development and test database servers",
    builder: noOptions,
    run: up,
  }),
  command({
    command: "down",
    describe: "Stop the database servers. The test server's databases go with it",
    builder: noOptions,
    run: down,
  }),
  command({
    command: "migrate",
    describe:
      "Make this checkout's development database if it's missing, and migrate it. If it has a migration that this checkout lacks or has changed, empty it first in a worktree, or stop in the main checkout",
    builder: noOptions,
    run: migrateDevelopmentDatabase,
  }),
  command({
    command: "reset [DATABASE]",
    describe: "Empty a local database and migrate it. Refuses a test database that a run is using",
    builder: (parser: Parser) =>
      parser.positional("DATABASE", {
        choices: DATABASE_ROLES,
        default: "dev" as const,
        describe: "The database to empty. dev is this checkout's development database",
      }),
    run: ({ DATABASE: role }) => resetRole(role),
  }),
  command({
    command: "cleanup",
    describe: "List the development databases of worktrees that no longer exist",
    builder: (parser: Parser) =>
      parser.option("drop", { type: "boolean", describe: "Drop the listed databases" }),
    run: ({ drop }) => cleanUp(drop === true),
  }),
  command({
    command: "url",
    describe: "Print the address of this checkout's development database",
    builder: noOptions,
    run: () => {
      const { name, url } = developmentDatabase(ROOT);
      return Promise.resolve({ text: url, data: { name, url } });
    },
  }),
];

export { DATABASE_COMMANDS };
