import { type Command, command, commandGroup, noOptions, type Parser } from "@/cli/base/command.ts";
import { migrateRelease } from "@/cli/drudgery-ops/features/release/migrate.ts";
import { smoke } from "@/cli/drudgery-ops/features/release/smoke.ts";

const RELEASE_COMMANDS: readonly Command[] = [
  commandGroup({
    command: "release",
    describe: "Run a step of a release. The release workflow uses these",
    commands: [
      command({
        command: "migrate",
        describe: "Apply the pending migrations to the database in DATABASE_URL",
        builder: noOptions,
        run: migrateRelease,
      }),
      command({
        command: "smoke <URL>",
        describe: "Check that a deployed site answers",
        builder: (parser: Parser) =>
          parser
            .positional("URL", {
              type: "string",
              demandOption: true,
              describe: "The site's address",
            })
            .option("without-database", {
              type: "boolean",
              describe: "Leave out the check that needs the database",
            }),
        run: ({ URL: url, withoutDatabase }) => smoke(url, withoutDatabase !== true),
      }),
    ],
  }),
];

export { RELEASE_COMMANDS };
