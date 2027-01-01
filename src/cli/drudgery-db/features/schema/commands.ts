import { type Command, command, noOptions, type Parser } from "@/cli/base/command.ts";
import { checkSchema } from "@/cli/drudgery-db/features/schema/check.ts";
import { generateMigration } from "@/cli/drudgery-db/features/schema/generate.ts";
import { squashMigrations } from "@/cli/drudgery-db/features/schema/squash.ts";

const SCHEMA_COMMANDS: readonly Command[] = [
  command({
    command: "generate",
    describe: "Generate a migration from the changed tables in src/server/shared/db/tables/",
    builder: (parser: Parser) =>
      parser.options({
        name: { type: "string", requiresArg: true, describe: "The migration's name" },
        custom: { type: "boolean", describe: "Make an empty migration, to write by hand" },
      }),
    run: generateMigration,
  }),
  command({
    command: "check",
    describe: "Check whether the site's tables need a migration",
    builder: noOptions,
    run: checkSchema,
  }),
  command({
    command: "squash",
    describe:
      "Replace all the migrations with one that makes the same database. Release every migration first",
    builder: noOptions,
    run: squashMigrations,
  }),
];

export { SCHEMA_COMMANDS };
