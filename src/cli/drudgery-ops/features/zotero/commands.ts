import { type Command, command, commandGroup, type Parser } from "@/cli/base/command.ts";
import { sealStoredKeys } from "@/cli/drudgery-ops/features/zotero/seal-keys.ts";
import { withEnvironment } from "@/cli/drudgery-ops/shared/environments.ts";

const ZOTERO_COMMANDS: readonly Command[] = [
  commandGroup({
    command: "zotero",
    describe: "Look after the stored Zotero keys",
    commands: [
      command({
        command: "seal-keys <ENVIRONMENT>",
        describe:
          "Seal an environment's stored Zotero keys with its ZOTERO_KEY_SECRET, and print counts",
        builder: (parser: Parser) =>
          withEnvironment(parser).option("count", {
            type: "boolean",
            describe: "Only count the keys by how they are stored, and change nothing",
          }),
        run: ({ ENVIRONMENT: environment, count }) => sealStoredKeys(environment, count === true),
      }),
    ],
  }),
];

export { ZOTERO_COMMANDS };
